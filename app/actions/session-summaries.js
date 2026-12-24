'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { geminiClient } from '@/lib/gemini/client';
import { isUuid, requireUser, safeError } from '@/lib/security/access';
import { reserveQuota } from '@/lib/security/quota';
import { acquire } from '../../lib/gemini/runtime.mjs';
import { planSummary, renderSummary } from '../../lib/langgraph/session-summary.mjs';

const denied = { error: 'This session or its sources are no longer available.', unavailable: true };

export async function sessionSummaries(action, room = null, session = null) {
  if (!['list', 'open', 'generate'].includes(action) || (room !== null && !isUuid(room)) ||
      (action !== 'list' && !isUuid(session)) || (action === 'list' && session !== null)) return denied;
  const signal = AbortSignal.timeout(action === 'generate' ? 45000 : 10000);
  let release;
  try {
    const client = await createClient({ signal });
    const actor = await requireUser(client);
    const read = async (db, operation) => {
      const { data, error } = await db.rpc('focusroom_session_summaries', {
        p_action: operation, p_room: room, p_session: session,
      }).abortSignal(signal);
      if (error && error.code !== '42501') throw new Error('Session lookup failed');
      return !error && data?.status === 'ok' ? data : null;
    };
    if (action === 'list') {
      const list = await read(client, 'list');
      return list ? { sessions: list.sessions } : denied;
    }
    let current = client;
    if (action === 'generate') {
      release = acquire('summary:' + actor.id + ':' + session.toLowerCase());
      if (!release) return { error: 'This summary is already being generated. Check saved summaries shortly.' };
      const source = (await read(client, 'prepare'))?.source;
      if (!source) return denied;
      const picks = await planSummary(source.messages, async prompt => {
        await reserveQuota(actor.id, 'session_summary', 2, AbortSignal.any([signal, AbortSignal.timeout(3500)]));
        return geminiClient.generate({ ...prompt, config: { ...prompt.config,
          abortSignal: AbortSignal.any([signal, AbortSignal.timeout(30000)]) } });
      }, signal);
      current = await createClient({ signal });
      if ((await requireUser(current)).id !== actor.id) return denied;
      const { data } = await current.auth.getClaims();
      if (data?.claims?.sub !== actor.id || !['aal1','aal2'].includes(data.claims.aal)) return denied;
      const saved = await createAdminClient().rpc('publish_focusroom_session_summary', {
        p_actor: actor.id, p_aal: data.claims.aal, p_session: session, p_until: source.until,
        p_fingerprint: source.fingerprint, p_live: source.live, p_board: source.board, p_picks: picks,
      }).abortSignal(signal);
      if (saved.error?.code === '42501') return denied;
      if (saved.error || !isUuid(saved.data)) throw new Error('Publication failed');
    }
    const saved = await read(current, 'open');
    return saved ? { summary: renderSummary(saved.source, saved.picks) } : denied;
  } catch (err) {
    return { error: signal.aborted ? 'Session summary timed out. Try again.' :
      safeError(err, 'Could not verify the session summary. Check saved summaries or try again.') };
  } finally { release?.(); }
}
