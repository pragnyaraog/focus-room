import 'server-only';
import { getSupabaseConfig } from './config';
import { createServerClient } from "@supabase/ssr";
import { recoveryCookie } from "@/lib/auth/recovery";
import { protectedIdentity, protectionFailure } from "@/lib/auth/protected";
import { cookies } from "next/headers";
import { fetchWithTimeout } from "./fetch-helper";

export async function createAuthClient({ signal } = {}) {
    const cookieStore = await cookies();
    const { url, anonKey } = getSupabaseConfig();

    return createServerClient(
        url,
        anonKey,
        {
            global: {
                fetch: (input, init) => (signal || init?.signal ? fetch : fetchWithTimeout)(input, {
                    ...init, cache: "no-store",
                    ...(signal ? { signal: init?.signal ? AbortSignal.any([signal, init.signal]) : signal } : {}),
                }),
            },
            cookies: {
                getAll() {
                    return cookieStore.getAll();
                },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) => {
                            cookieStore.set(name, value, options);
                        });
                    } catch {
                        // Called from a Server Component.
                        // Middleware handles session refresh.
                    }
                },
            },
        }
    );
}
export async function createClient(options) {
    const client = await createAuthClient(options);
    const auth = client.auth;
    const getUser = auth.getUser.bind(auth);
    let identity;
    const proof = (await cookies()).get(recoveryCookie)?.value;
    // Existing data actions all derive their actor through getUser.
    const guardedGetUser = async (...args) => {
        if (args.length) return { data: { user: null }, error: { status: 401 } };
        identity ??= protectedIdentity({ getUser, getClaims: auth.getClaims.bind(auth) }, proof);
        const { user, status } = await identity;
        const failure = protectionFailure(status);
        return !failure
            ? { data: { user }, error: null }
            : { data: { user: null }, error: { status: failure.status, code: failure.code } };
    };
    return new Proxy(client, {
        get(target, key) {
            if (key === 'auth') return new Proxy(auth, {
                get(provider, property) {
                    if (property === 'getUser') return guardedGetUser;
                    const value = Reflect.get(provider, property);
                    return typeof value === 'function' ? value.bind(provider) : value;
                },
            });
            const value = Reflect.get(target, key);
            return typeof value === 'function' ? value.bind(target) : value;
        },
    });
}
