'use server';

import { createHash } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { geminiClient } from '@/lib/gemini/client';
import { isUuid, safeError } from '@/lib/security/access';
import { reserveQuota } from '@/lib/security/quota';
import { noteConfig, noteEvidence, notePrompt, validateNote } from '../../lib/study-notes/note.mjs';

const unavailable = { status: 'unavailable', error: 'Note or source no longer available.' };

export async function studyNotes(action, input = {}) {
  if (!['library', 'open', 'save', 'delete'].includes(action) ||
      (action !== 'library' && !isUuid(input?.id)) ||
      (['save', 'delete'].includes(action) && !Number.isSafeInteger(input.revision)) ||
      (action === 'save' && (typeof input.title !== 'string' || !input.title.trim() || input.title.length > 100 ||
        typeof input.body !== 'string' || input.body.length > 24000))) return { error: 'Check the note title and content.' };
  try {
    const signal = AbortSignal.timeout(10000);
    const client = await createClient({ signal });
    const { data: { user } } = await client.auth.getUser();
    if (!user) throw new Error('Unauthorized');
    const result = await client.rpc('focusroom_study_notes', {
      p_action: action, p_id: input.id ?? null, p_revision: input.revision ?? null,
      p_title: input.title ?? null, p_body: input.body ?? null,
    }).abortSignal(signal);
    if (result.data?.status === 'unavailable' || result.error?.code === '42501') return unavailable;
    if (result.data?.status === 'stale') return { error: 'This note changed. Reopen it before saving.' };
    if (result.data?.status !== 'ok') throw new Error();
    if (action !== 'library') return result.data;
    const list = await client.rpc('list_focusroom_quiz_documents').abortSignal(signal);
    if (list.error) throw new Error();
    return { ...result.data, documents: list.data };
  } catch { return { error: 'Could not complete the note request. Try again.' }; }
}

export async function generateStudyNote(input, requestId) {
  const config = noteConfig(input);
  if (!config || !isUuid(requestId)) return { error: 'Check the note settings and select up to three documents.' };
  const signal = AbortSignal.timeout(45000);
  let owner;
  let service;
  let claim;
  try {
    const supabase = await createClient({ signal });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return unavailable;
    owner = user.id;
    const { data, error } = await supabase.rpc('prepare_focusroom_quiz', { p_documents: config.documentIds }).abortSignal(signal);
    if (error) return { error: 'Could not check the selected documents. Try again.' };
    if (data?.status !== 'eligible') return { error: 'One or more selected documents are unavailable or not fully indexed.' };
    const evidence = noteEvidence(data.items, config);
    if (!evidence) return { error: 'There is not enough distinct evidence. Select more material.' };

    service = createAdminClient();
    const claimed = await service.rpc('claim_focusroom_study_note', { p_actor: owner, p_request: requestId }).abortSignal(signal);
    if (claimed.error) return { error: 'Could not start note generation. Try again.' };
    if (claimed.data?.noteId) return { noteId: claimed.data.noteId };
    claim = claimed.data?.claim;
    if (!claim) return { error: 'Note generation is already in progress. Retry the same request shortly.' };

    const prompt = notePrompt(config, evidence);
    const check = await supabase.rpc('prepare_focusroom_quiz', { p_documents: config.documentIds }).abortSignal(signal);
    if (check.error || check.data?.status !== 'eligible' ||
        JSON.stringify(check.data.items) !== JSON.stringify(data.items)) return unavailable;
    await reserveQuota(owner, 'study_note_generation', 2, AbortSignal.any([signal, AbortSignal.timeout(3500)]));
    const response = await geminiClient.generate({
      ...prompt, config: { ...prompt.config, abortSignal: AbortSignal.any([signal, AbortSignal.timeout(30000)]) },
    });
    if (!response.success) return { error: 'The AI provider could not finish the note. Try again.' };
    const blocks = validateNote(response.text, config, evidence);
    if (!blocks) return { error: 'The note could not be verified. Try another format or select more material.' };
    const rows = new Map(data.items.map((item) => [item.chunk_id, item]));
    const sources = evidence.map((item) => {
      const row = rows.get(item.chunkId);
      return {
        chunk_id: item.chunkId, digest: createHash('sha256').update(item.content).digest('hex'),
        object_id: row.object_id, object_version: row.object_version, page_number: item.pageNumber,
        chunk_index: item.chunkIndex, source_start: item.sourceStart, source_end: item.sourceEnd,
      };
    });
    const fresh = await createClient({ signal });
    const { data: { user: current } } = await fresh.auth.getUser();
    if (current?.id !== owner) return unavailable;
    const { data: identity } = await fresh.auth.getClaims();
    const aal = identity?.claims?.sub === owner ? identity.claims.aal : null;
    if (aal !== 'aal1' && aal !== 'aal2') return unavailable;
    const published = await service.rpc('publish_focusroom_study_note', {
      p_actor: owner, p_aal: aal, p_request: requestId, p_claim: claim, p_title: config.title,
      p_format: config.format,
      p_documents: config.documentIds, p_blocks: blocks, p_sources: sources,
    }).abortSignal(signal);
    if (published.error?.code === '42501') return unavailable;
    return isUuid(published.data) ? { noteId: published.data }
      : { error: 'Could not confirm note publication. Retry the same request or check your library.' };
  } catch (error) {
    return { error: signal.aborted ? 'Note generation timed out. Retry the same request.' : safeError(error, 'Could not generate the note. Try again.') };
  } finally {
    if (service && claim) {
      try {
        await service.rpc('release_focusroom_study_note', { p_actor: owner, p_claim: claim }).abortSignal(AbortSignal.timeout(2500));
      } catch { /* The claim expires if release cannot be confirmed. */ }
    }
  }
}
