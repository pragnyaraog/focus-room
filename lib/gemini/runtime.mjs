// No user input, identifiers, exception messages or provider payloads enter metrics.
const operations = new Set(['count','generate','embed','stream_open','stream','quota','duplicate','extract']);
const outcomes = new Set(['ok','error','cancelled','timeout','denied','busy']);
export function metric(operation, outcome, started, units = 0) {
  if (process.env.FOCUSROOM_AI_METRICS !== '1' || !operations.has(operation) || !outcomes.has(outcome)) return;
  console.info(JSON.stringify({ event: 'focusroom_ai', operation, outcome,
    elapsedMs: Math.max(0, Math.round(performance.now() - started)),
    units: Number.isSafeInteger(units) && units >= 0 ? units : 0 }));
}

// Bound waiting even if a transport does not settle promptly on abort. The same signal
// is passed to the SDK so the underlying request is cancelled as well.
export async function bounded(signal, work) {
  signal.throwIfAborted();
  let stop;
  const aborted = new Promise((_, reject) => {
    stop = () => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
  });
  try {
    const result = await Promise.race([aborted, Promise.resolve().then(() => { signal.throwIfAborted(); return work(); })]);
    signal.throwIfAborted();
    return result;
  } finally { signal.removeEventListener('abort', stop); }
}

export async function measured(operation, signal, work) {
  const start = performance.now();
  try {
    const result = await bounded(signal, work);
    metric(operation, 'ok', start);
    return result;
  } catch (error) {
    metric(operation, !signal.aborted ? 'error' : signal.reason?.name === 'TimeoutError' ? 'timeout' : 'cancelled', start);
    throw error;
  }
}

// Process-local duplicate suppression complements database leases and shared quota enforcement.
const active = new Set();
export function acquire(key) {
  if (active.has(key)) {
    metric('duplicate', 'busy', performance.now());
    return null;
  }
  active.add(key);
  let released = false;
  return () => {
    if (!released) active.delete(key);
    released = true;
  };
}
