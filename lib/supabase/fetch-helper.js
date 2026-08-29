/**
 * A custom fetch wrapper that aborts after a specified timeout.
 * This prevents the application from blocking indefinitely when the Supabase server is down or unreachable.
 */
export const fetchWithTimeout = (url, options = {}) => {
  const controller = new AbortController();
  const id = setTimeout(() => {
    console.warn(`[fetchWithTimeout] Request to ${url} TIMED OUT after 2000ms`);
    controller.abort();
  }, 2000); // 2-second timeout

  console.log(`[fetchWithTimeout] FETCH ${options.method || 'GET'} ${url}`);

  return fetch(url, { ...options, signal: controller.signal })
    .then((res) => {
      clearTimeout(id);
      console.log(`[fetchWithTimeout] RESPONSE ${res.status} from ${url}`);
      return res;
    })
    .catch((err) => {
      clearTimeout(id);
      console.error(`[fetchWithTimeout] FETCH ERROR for ${url}:`, err);
      throw err;
    });
};
