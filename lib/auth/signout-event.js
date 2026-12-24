export const SIGN_OUT_EVENT = 'focusroom:sign-out';

export function publishSignOut() {
  try {
    window.localStorage.setItem(SIGN_OUT_EVENT, crypto.randomUUID());
  } catch {
    // Other tabs also revalidate when they become visible.
  }
}

export function createSignOutListener({ storage, stopRefresh, goToLogin }) {
  function readSignal() {
    try {
      return storage().getItem(SIGN_OUT_EVENT);
    } catch {
      return null;
    }
  }

  const initialSignal = readSignal();
  let leaving = false;

  function leave() {
    if (leaving) return;
    leaving = true;
    stopRefresh();
    goToLogin();
  }

  return {
    leave,
    onStorage(event) {
      if (event.key === SIGN_OUT_EVENT && event.newValue && event.newValue !== initialSignal) leave();
    },
    isLeaving() {
      const signal = readSignal();
      if (signal && signal !== initialSignal) leave();
      return leaving;
    },
  };
}
