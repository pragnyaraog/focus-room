const protectedRoots = ['dashboard', 'study-rooms', 'doubt-solver', 'quizzes', 'flashcards', 'documents', 'notes', 'ai-matching',
  'study-partners', 'messages', 'profile', 'settings', 'analytics', 'calendar', 'planner', 'notifications'];
const matches = (path, root) => path === root || path.startsWith(root + '/');

export function protectedPage(path) {
  return protectedRoots.some((root) => matches(path, '/' + root));
}

export function protectedApi(path) {
  return matches(path, '/api') && path !== '/api/webhooks/supabase' && path !== '/api/auth';
}

export function safeDestination(value, fallback = '/dashboard') {
  if (typeof value !== 'string' || value.length > 1024 || !value.startsWith('/') ||
      /[\\%\x00-\x20\x7f]/.test(value) || value.startsWith('//')) return fallback;
  const parsed = new URL(value, 'https://local.invalid');
  return protectedPage(parsed.pathname) ? parsed.pathname + parsed.search : fallback;
}

export function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function passwordError(password, confirmation) {
  if (typeof password !== 'string' || password.length < 12 || new TextEncoder().encode(password).length > 72 ||
      !password.trim()) return 'Use at least 12 characters and at most 72 UTF-8 bytes.';
  return password === confirmation ? null : 'Passwords must match.';
}

export function needsMfa(user, claims) {
  return Boolean(user?.factors?.some((factor) => factor.status === 'verified')) && claims?.aal !== 'aal2';
}

export function isFreshMfa(claims, now = Date.now() / 1000) {
  return claims?.aal === 'aal2' && Boolean(claims.amr?.some(({ method, timestamp }) =>
    method === 'totp' && typeof timestamp === 'number' && timestamp <= now && now - timestamp <= 300));
}

export function oauthCallbackCode(parameters) {
  const codes = parameters.getAll('code');
  return !parameters.has('error') && codes.length === 1 && /^[a-zA-Z0-9_-]{1,512}$/.test(codes[0])
    ? codes[0] : null;
}
