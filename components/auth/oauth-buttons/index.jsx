"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"

export default function OAuthButtons() {
    const handleGoogleSignIn = async () => {
        const supabase = createClient()
        await supabase.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${window.location.origin}/auth/callback` },
        })
    }

    return (
        <div className="flex flex-col sm:flex-row gap-3 w-full">
            {/* Google Button */}
            <button
                type="button"
                className="flex-1 flex items-center justify-center gap-2.5 h-10 px-4 rounded-lg border border-white/8 bg-surface text-white text-sm hover:bg-white/5 hover:border-white/15 transition-all select-none active:scale-[0.98]"
                onClick={handleGoogleSignIn}
            >
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                    <path
                        fill="#EA4335"
                        d="M12 5.04c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.74 14.97.67 12 .67 7.7.67 3.99 3.14 2.18 6.73l3.66 2.85c.87-2.6 3.3-4.54 6.16-4.54z"
                    />
                    <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06L2.18 4.21C1.43 5.7 1 7.37 1 9.15s.43 3.45 1.18 4.94l3.66-2.85z"
                    />
                    <path
                        fill="#34A853"
                        d="M12 21.33c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84c1.81 3.59 5.52 6.06 9.82 6.06z"
                    />
                </svg>
                <span>Google</span>
            </button>

            {/* GitHub Button */}
            <button
                type="button"
                className="flex-1 flex items-center justify-center gap-2.5 h-10 px-4 rounded-lg border border-white/8 bg-surface text-white text-sm hover:bg-white/5 hover:border-white/15 transition-all select-none active:scale-[0.98]"
                onClick={() => console.log("Mock OAuth: GitHub sign-in clicked")}
            >
                <svg className="w-4 h-4 fill-white flex-shrink-0" viewBox="0 0 24 24">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.11.82-.26.82-.577v-2.234c-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.43.372.82 1.102.82 2.222v3.293c0 .319.22.694.825.576C20.565 21.795 24 17.3 24 12c0-6.63-5.37-12-12-12z" />
                </svg>
                <span>GitHub</span>
            </button>
        </div>
    )
}