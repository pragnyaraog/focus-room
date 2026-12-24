import 'server-only';

import { createAdminClient } from '../supabase/admin.js';
import { metric } from '../gemini/runtime.mjs';
import { AccessError } from './access.js';

// The service-only RPC atomically reserves the whole operation before provider work.
export async function reserveQuota(userId, operation, units = 1, signal = AbortSignal.timeout(3500)) {
  const start = performance.now();
  let result;
  try {
    result = await createAdminClient().rpc('reserve_focusroom_quota', {
      p_actor: userId,
      p_operation: operation,
      p_units: units,
    }).abortSignal(signal);
  } catch {
    metric('quota', 'error', start);
    throw new AccessError(503, 'Usage controls are temporarily unavailable.');
  }
  if (result.error || typeof result.data !== 'boolean') {
    metric('quota', 'error', start);
    throw new AccessError(503, 'Usage controls are temporarily unavailable.');
  }
  metric('quota', result.data ? 'ok' : 'denied', start, result.data ? units : 0);
  if (!result.data) throw new AccessError(429, 'Usage limit reached. Try again later.');
}
