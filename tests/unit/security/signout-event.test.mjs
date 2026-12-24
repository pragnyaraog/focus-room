import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSignOutListener, SIGN_OUT_EVENT } from '../../../lib/auth/signout-event.js';

function receivingTab(signal) {
  const calls = [];
  const listener = createSignOutListener({
    storage: () => ({ getItem: () => signal }),
    stopRefresh: () => calls.push('stop refresh'),
    goToLogin: () => calls.push('replace with login'),
  });
  return { calls, listener, updateSignal: (value) => { signal = value; } };
}

test('receiving a successful logout stops refresh and navigates exactly once', () => {
  const { calls, listener, updateSignal } = receivingTab('previous');
  listener.onStorage({ key: SIGN_OUT_EVENT, newValue: 'previous' });
  listener.onStorage({ key: SIGN_OUT_EVENT, newValue: null });
  assert.equal(listener.isLeaving(), false);
  listener.onStorage({ key: SIGN_OUT_EVENT, newValue: 'new' });
  updateSignal('new');
  assert.equal(listener.isLeaving(), true);
  listener.leave();
  assert.deepEqual(calls, ['stop refresh', 'replace with login']);
});

test('foreground revalidation handles a logout missed while the tab was suspended', () => {
  const { calls, listener, updateSignal } = receivingTab(null);
  updateSignal('new');
  assert.equal(listener.isLeaving(), true);
  listener.onStorage({ key: SIGN_OUT_EVENT, newValue: 'new' });
  assert.deepEqual(calls, ['stop refresh', 'replace with login']);
});
