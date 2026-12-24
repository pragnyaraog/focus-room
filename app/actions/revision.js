'use server';

import { createClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/security/access';
import { dailyPlan } from '../../lib/revision/plan.mjs';

function validChange(change) {
  if (typeof change?.key !== 'string' || typeof change.done !== 'boolean' ||
      typeof change.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(change.day)) return false;
  const [kind, id, ...extra] = change.key.split(':');
  return !extra.length && (kind === 'start' ? ['notes','documents','recall'].includes(id) :
    ['deck','quiz','note','study','summary'].includes(kind) && isUuid(id));
}

export async function revisionPlan(change = null) {
  if (change !== null && !validChange(change)) return { error: 'Invalid revision task.' };
  try {
    const signal = AbortSignal.timeout(10000);
    const client = await createClient({ signal });
    const { data: { user } } = await client.auth.getUser();
    if (!user) throw new Error('Unauthorized');
    const { data, error } = await client.rpc('focusroom_daily_revision', {
      p_key: change?.key ?? null, p_done: change?.done ?? null, p_day: change?.day ?? null,
    }).abortSignal(signal);
    if (error || data?.status !== 'ok') throw new Error();
    return { plan: dailyPlan(data) };
  } catch {
    return { error: 'Your revision plan could not be verified. Refresh to check today’s tasks.' };
  }
}
