import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acquire, bounded, metric } from '../../../lib/gemini/runtime.mjs';

test('abort bounds stalled work and prevents starting cancelled calls', async () => {
  const ctrl = new AbortController();
  const stalled = bounded(ctrl.signal, () => new Promise(() => {}));
  await Promise.resolve();
  ctrl.abort();
  await assert.rejects(stalled, { name: 'AbortError' });
  await assert.rejects(bounded(ctrl.signal, () => assert.fail()), { name: 'AbortError' });
});

test('repeated cleanup cannot unlock the next request', () => {
  const release = acquire('request');
  release();
  const next = acquire('request');
  release();
  assert.equal(acquire('request'), null);
  next();
});

test('metrics omit arbitrary labels and payloads', t => {
  const previous = process.env.FOCUSROOM_AI_METRICS;
  process.env.FOCUSROOM_AI_METRICS = '1';
  t.after(() => { if (previous === undefined) delete process.env.FOCUSROOM_AI_METRICS; else process.env.FOCUSROOM_AI_METRICS = previous; });
  const log = t.mock.method(console, 'info', () => {});
  metric('private', 'error', performance.now());
  metric('quota', 'private', performance.now());
  metric('quota', 'denied', performance.now(), 'private');
  assert.equal(log.mock.callCount(), 1);
  assert.doesNotMatch(log.mock.calls[0].arguments[0], /private/);
});
