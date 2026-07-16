"use client"

import React from "react"
import Link from "next/link"

export default function Hero() {
    return (
        <section className="relative pt-24 pb-10 md:pt-28 md:pb-14 overflow-hidden">
            {/* Background radial glows */}
            <div className="absolute top-0 left-1/4 -translate-x-1/2 w-[600px] h-[400px] rounded-full bg-[#FF8E72]/5 blur-[120px] pointer-events-none" />
            <div className="absolute top-20 right-1/4 translate-x-1/2 w-[600px] h-[400px] rounded-full bg-[#6366F1]/5 blur-[120px] pointer-events-none" />

            <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">

                    {/* Left Column: Heading and Info */}
                    <div className="lg:col-span-7 flex flex-col items-start text-left animate-fade-in [animation-delay:100ms]">
                        {/* Badge */}
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-indigo-500/20 bg-[#6366F1]/10 mb-6 text-xs text-[#8B5CF6] font-medium tracking-wide animate-fade-in">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                            RAG-grounded
                            <span className="opacity-40">•</span>
                            LangGraph agents
                            <span className="opacity-40">•</span>
                            live now
                        </div>

                        {/* Headline */}
                        <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-white leading-[1.1] tracking-tight mb-6 animate-fade-in [animation-delay:200ms]">
                            A study room that already{" "}
                            <span className="bg-[#FF8E72]/10 text-white px-2 py-0.5 rounded border border-[#FF8E72]/20 inline-block my-1 pulse-glow-highlight">
                                knows what you're
                            </span>{" "}
                            <span className="bg-[#FF8E72]/10 text-white px-2 py-0.5 rounded border border-[#FF8E72]/20 inline-block my-1 pulse-glow-highlight">
                                studying.
                            </span>
                        </h1>

                        {/* Subheadline */}
                        <p className="text-base sm:text-lg text-text-body max-w-xl leading-relaxed mb-8 animate-fade-in [animation-delay:300ms]">
                            Discord gives you a room. We give you one that finds you the right partner,
                            reads your notes so you don't explain twice, and remembers what your group covered.
                        </p>

                        {/* CTA Buttons */}
                        <div className="flex flex-wrap items-center gap-4 mb-6 animate-fade-in [animation-delay:400ms]">
                            <Link href="/signup">
                                <button className="bg-[#FF8E72] hover:bg-[#FF7A5C] text-black text-xs sm:text-sm font-semibold px-8 py-4 rounded-xl flex items-center gap-2 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_30px_rgba(255,142,114,0.35)] active:scale-95">
                                    Get started for free
                                    <svg className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                                    </svg>
                                </button>
                            </Link>
                            <Link href="/login">
                                <button className="border border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs sm:text-sm font-medium px-8 py-4 rounded-xl transition-all duration-300 hover:-translate-y-0.5 active:scale-95">
                                    I have an account
                                </button>
                            </Link>
                        </div>

                        {/* Sub-badge Info */}
                        <div className="text-xs text-text-body/60 flex flex-wrap items-center gap-x-3 gap-y-1 animate-fade-in [animation-delay:500ms]">
                            <span>• Free, no card needed</span>
                            <span>• 2 min setup</span>
                            <span>• Works on any device</span>
                        </div>
                    </div>

                    {/* Right Column: Visual Mockup */}
                    <div className="lg:col-span-5 w-full animate-fade-in [animation-delay:300ms]">
                        <div className="relative rounded-2xl border border-white/10 bg-[#12172A]/40 backdrop-blur-md shadow-2xl overflow-hidden p-6 flex flex-col gap-6">

                            {/* Mockup Title bar */}
                            <div className="flex items-center justify-between border-b border-white/5 pb-4">
                                <div className="flex gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]/70"></span>
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF8E72]/70"></span>
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]/70"></span>
                                </div>
                                <span className="text-[11px] text-text-body/50 font-mono">
                                    doubt-solver · rotational_mechanics.pdf
                                </span>
                                <div className="w-12"></div> {/* spacer */}
                            </div>

                            {/* User Chat Bubble (Peach Bordered) */}
                            <div className="border border-[#FF8E72]/30 bg-[#FF8E72]/5 rounded-xl p-4 self-end max-w-[90%]">
                                <p className="text-xs sm:text-sm text-white/95 leading-relaxed">
                                    Why does a solid sphere beat a hollow cylinder down an incline?
                                </p>
                            </div>

                            {/* AI Chat Bubble */}
                            <div className="flex flex-col items-start max-w-[90%]">
                                {/* AI Badge */}
                                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-indigo-500/20 bg-[#6366F1]/15 text-[10px] text-[#8B5CF6] font-medium mb-2.5">
                                    <span className="w-1 h-1 rounded-full bg-indigo-500"></span>
                                    grounded
                                    <span className="opacity-30">•</span>
                                    1 source
                                </div>

                                {/* Answer Text */}
                                <p className="text-xs sm:text-sm text-white/95 leading-relaxed bg-white/[0.02] border border-white/5 rounded-xl p-4">
                                    Smaller moment of inertia means less energy goes into spin, more into forward motion — so the sphere accelerates faster.
                                </p>

                                {/* Source File Badge */}
                                <div className="flex items-center gap-2 border border-white/10 bg-white/5 rounded-lg px-3 py-2 mt-3 text-[11px] text-text-body font-medium select-none">
                                    <span>📄</span>
                                    <span className="font-mono text-white/80">rotational_mechanics.pdf</span>
                                    <span className="opacity-30">•</span>
                                    <span className="text-white/55">p.142</span>
                                </div>
                            </div>

                        </div>
                    </div>

                </div>
            </div>
        </section>
    )
}