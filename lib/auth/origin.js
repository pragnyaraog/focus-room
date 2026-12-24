import 'server-only';

export function appOrigin() {
  const url = new URL(process.env.FOCUSROOM_APP_ORIGIN);
  if (url.href !== url.origin + '/' || url.username || url.password ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)))) {
    throw new Error('Configure FOCUSROOM_APP_ORIGIN.');
  }
  return url.origin;
}
