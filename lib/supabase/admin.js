/**
 * ⚠️ SERVER ONLY
 *
 * Never import this file into:
 * - Client Components ("use client")
 * - Browser-side code
 *
 * This client uses the Secret/Service Role key and bypasses
 * Row Level Security (RLS).
 */

import { createClient } from "@supabase/supabase-js";
import { fetchWithTimeout } from "./fetch-helper";

export function createAdminClient() {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
        process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key',
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
            },
            global: {
                fetch: fetchWithTimeout,
            },
        }
    );
}