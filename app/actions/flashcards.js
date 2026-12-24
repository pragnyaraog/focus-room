'use server';

import { createHash } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { geminiClient } from '@/lib/gemini/client';
import { isUuid, safeError } from '@/lib/security/access';
import { reserveQuota } from '@/lib/security/quota';
import { verifySemantics } from '../../lib/ai/semantic-verify.mjs';
import { deckConfig, deckPrompt, prepareDeckEvidence, ratings, validateDeck } from '../../lib/flashcards/deck.mjs';

const unavailable = { status: 'unavailable', error: 'Deck or source no longer available.' };

export async function flashcardWorkspace(action, input = {}) {
  if (!['library', 'open', 'queue', 'practice', 'source', 'rate', 'summary'].includes(action) ||
      (action !== 'library' && !isUuid(input?.deckId)) ||
      (['source', 'rate'].includes(action) && (!Number.isInteger(input.card) || input.card < 1 || input.card > 20)) ||
      (['rate', 'summary'].includes(action) && !isUuid(input.session)) ||
      (action === 'rate' && (!isUuid(input.event) || !Number.isSafeInteger(input.revision) ||
        input.revision < 0 || !ratings.includes(input.rating)))) {
    return { status: 'error', error: 'Invalid deck or review request.' };
  }
  try {
    const signal = AbortSignal.timeout(8000);
    const supabase = await createClient({ signal });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return unavailable;
    const { data, error } = await supabase.rpc('focusroom_flashcard_workspace', {
      p_action: action, p_deck: input.deckId ?? null, p_card: input.card ?? null,
      p_event: input.event ?? null, p_revision: input.revision ?? null,
      p_rating: input.rating ?? null, p_session: input.session ?? null,
    }).abortSignal(signal);
    if (data?.status === 'unavailable' || error?.code === '42501') return unavailable;
    if (data?.status === 'stale') return { status: 'stale', error: 'This card changed. Refresh the due queue before continuing.' };
    if (data?.status === 'conflict') return { status: 'conflict', error: 'This review was already used with different details.' };
    if (!error && data?.status === 'ok') return data;
  } catch { /* Use a safe, retryable error. */ }
  return { status: 'error', error: 'Could not confirm the flashcard operation. Try again.' };
}

export async function generateFlashcards(input, requestId) {
  const config = deckConfig(input);
  if (!config || !isUuid(requestId)) return { error: 'Check the deck settings and select up to three documents.' };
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
    const evidence = prepareDeckEvidence(data.items, config);
    if (!evidence) return { error: 'There is not enough distinct evidence. Choose fewer cards, adjust the topic, or select more material.' };

    service = createAdminClient();
    const claimed = await service.rpc('claim_focusroom_flashcards', { p_actor: owner, p_request: requestId }).abortSignal(signal);
    if (claimed.error) return { error: 'Could not start deck generation. Try again.' };
    if (claimed.data?.deckId) return { deckId: claimed.data.deckId };
    claim = claimed.data?.claim;
    if (!claim) return { error: 'Deck generation is already in progress. Retry the same request shortly.' };

    const check = await supabase.rpc('prepare_focusroom_quiz', { p_documents: config.documentIds }).abortSignal(signal);
    if (check.error || check.data?.status !== 'eligible' ||
        JSON.stringify(check.data.items) !== JSON.stringify(data.items)) return unavailable;
    await reserveQuota(owner, 'flashcard_generation', 3, AbortSignal.any([signal, AbortSignal.timeout(3500)]));
    const prompt = deckPrompt(config, evidence);
    const response = await geminiClient.generate({
      ...prompt, config: { ...prompt.config, abortSignal: AbortSignal.any([signal, AbortSignal.timeout(30000)]) },
    });
    if (!response.success) return { error: 'The AI provider could not finish the deck. Try again.' };
    const cards = validateDeck(response.text, config, evidence);
    if (!cards) return { error: 'The deck could not be verified. Try fewer cards or adjust the topic.' };
    const verified = await verifySemantics({ kind: 'flashcards', question: config.topic || config.title,
      items: cards.map(item => ({ front: item.front, back: item.back,
        evidence: evidence.find(source => source.chunkId === item.chunk_id)?.content || '' })),
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      generate: request => geminiClient.generate(request) });
    if (!verified) return { error: 'The deck could not be verified. Try again.' };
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
    const published = await service.rpc('publish_focusroom_flashcards', {
      p_actor: owner, p_aal: aal, p_request: requestId, p_claim: claim, p_title: config.title,
      p_difficulty: config.difficulty, p_style: config.style, p_count: config.count,
      p_documents: config.documentIds, p_cards: cards, p_sources: sources,
    }).abortSignal(signal);
    if (published.error?.code === '42501') return unavailable;
    return isUuid(published.data) ? { deckId: published.data }
      : { error: 'Could not confirm deck publication. Retry the same request or check your library.' };
  } catch (error) {
    return { error: signal.aborted ? 'Deck generation timed out. Retry the same request.' : safeError(error, 'Could not generate the deck. Try again.') };
  } finally {
    if (service && claim) {
      try {
        await service.rpc('release_focusroom_flashcards', { p_actor: owner, p_claim: claim }).abortSignal(AbortSignal.timeout(2500));
      } catch { /* The claim expires if release cannot be confirmed. */ }
    }
  }
}
