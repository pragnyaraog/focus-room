"use client"

import React from "react"
import { usePathname } from "next/navigation"

export default function AuthLayout({ children }) {
    const pathname = usePathname()
    const isSignup = pathname?.includes("signup")
    const isForgot = pathname?.includes("forgot-password")
    const isReset = pathname?.includes("reset-password")
    const isVerify = pathname?.includes("verify-email")

    const headline = (
        <>
            Your room <br />
            remembers what <br />
            <span className="bg-[#FF8E72]/10 text-[#FF8E72] px-2 py-0.5 rounded border border-[#FF8E72]/20 inline-block mt-2 pulse-glow-highlight">
                you're studying.
            </span>
        </>
    )
    const description = "Log back in and pick up exactly where your group left off — same notes, same context, same doubts already answered."

    return (
        <div className="relative min-h-screen bg-[#000000] flex flex-row overflow-hidden grid-bg">

            {/* Left Column: Branding (hidden on mobile/tablet) */}
            <div className="hidden lg:flex lg:w-[50%] min-h-screen flex-col justify-center gap-12 p-16 relative overflow-hidden border-r border-white/5 bg-transparent">
                {/* Background radial glow */}
                <div className="absolute -bottom-20 -left-20 w-[420px] h-[420px] rounded-full bg-[#6366F1]/7 blur-[120px] pointer-events-none" />

                {/* Top: Brand info */}
                <div>
                    {/* Badge */}
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-indigo-500/20 bg-[#6366F1]/10 mb-8 text-xs text-[#8B5CF6] font-medium tracking-wide">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                        RAG-grounded
                        <span className="opacity-40">•</span>
                        LangGraph agents
                        <span className="opacity-40">•</span>
                        live now
                    </div>

                    {/* Headline */}
                    <h1 className="text-4xl font-bold text-white leading-[1.25] tracking-tight mb-6 max-w-md">
                        {headline}
                    </h1>

                    {/* Description */}
                    <p className="text-sm text-text-body/75 max-w-sm leading-relaxed">
                        {description}
                    </p>
                </div>

                {/* Bottom: Live Activity Card + Stats */}
                <div className="relative z-10 w-full max-w-[400px] flex flex-col gap-6">
                    {/* Live Activity Card */}
                    <div className="rounded-xl border border-white/5 bg-[#12172A]/30 backdrop-blur-md p-5 flex flex-col gap-4">
                        <div className="text-[10px] font-bold text-[#10B981] tracking-wider uppercase flex items-center gap-1.5 font-mono">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse"></span>
                            LIVE ACTIVITY
                        </div>

                        <div className="flex flex-col gap-3.5">
                            {/* Row 1 */}
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-7 h-7 rounded-full bg-[#FF8E72]/10 border border-[#FF8E72]/20 flex items-center justify-center text-xs font-bold text-[#FF8E72]">
                                        RS
                                    </div>
                                    <div className="text-xs text-white/80">
                                        <span className="font-semibold text-white">Ritika</span> matched into JEE Physics · Intermediate
                                    </div>
                                </div>
                                <span className="text-[10px] text-white/30 font-mono">now</span>
                            </div>

                            {/* Row 2 */}
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-7 h-7 rounded-full bg-[#8B5CF6]/10 border border-[#8B5CF6]/20 flex items-center justify-center text-xs font-bold text-[#A5B4FC]">
                                        AK
                                    </div>
                                    <div className="text-xs text-white/80">
                                        <span className="font-semibold text-white">Arjun</span> got a grounded answer · p.142
                                    </div>
                                </div>
                                <span className="text-[10px] text-white/30 font-mono">12s</span>
                            </div>

                            {/* Row 3 */}
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-7 h-7 rounded-full bg-[#10B981]/10 border border-[#10B981]/20 flex items-center justify-center text-xs font-bold text-[#6EE7B7]">
                                        MP
                                    </div>
                                    <div className="text-xs text-white/80">
                                        <span className="font-semibold text-white">Meera's</span> room summary was saved
                                    </div>
                                </div>
                                <span className="text-[10px] text-white/30 font-mono">41s</span>
                            </div>
                        </div>
                    </div>

                    {/* Stats Row */}
                    <div className="grid grid-cols-3 gap-4 pt-2">
                        <div>
                            <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">1,204</div>
                            <div className="text-[10px] text-text-body/55 leading-tight mt-0.5">studying right now</div>
                        </div>
                        <div>
                            <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">38k</div>
                            <div className="text-[10px] text-text-body/55 leading-tight mt-0.5">doubts answered</div>
                        </div>
                        <div>
                            <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">96%</div>
                            <div className="text-[10px] text-text-body/55 leading-tight mt-0.5">grounded, not guessed</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Column: Auth Forms */}
            <div className="w-full lg:w-[50%] min-h-screen bg-transparent flex flex-col justify-center px-6 sm:px-12 py-16 relative">
                {/* Subtle radial glow inside auth container */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full bg-[#FF8E72]/4 blur-[100px] pointer-events-none" />

                <div className="w-full max-w-[458px] mx-auto z-10 rounded-lg border border-white/8 bg-[#000000] p-10 sm:p-12 shadow-2xl">
                    {children}
                </div>
            </div>

        </div>
    )
}