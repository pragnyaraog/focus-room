"use client"

import React from "react"

export default function AuthLayout({ children }) {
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
        <div className="relative min-h-screen bg-transparent flex flex-row overflow-hidden">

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

            </div>

            {/* Right Column: Auth Forms */}
            <div className="w-full lg:w-[50%] min-h-screen bg-transparent flex flex-col justify-center px-6 sm:px-12 py-16 relative">
                {/* Subtle radial glow inside auth container */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full bg-[#FF8E72]/4 blur-[100px] pointer-events-none" />

                <div className="w-full max-w-[458px] mx-auto z-10 rounded-lg border border-white/8 bg-[#000000] p-6 sm:p-10 shadow-2xl">
                    {children}
                </div>
            </div>

        </div>
    )
}
