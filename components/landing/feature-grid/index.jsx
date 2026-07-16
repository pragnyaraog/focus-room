"use client"

import React from "react"
import Link from "next/link"
import {
    Target,
    Sparkles,
    FileText,
    BarChart2,
    Video,
    AlarmClock,
    ShieldAlert
} from "lucide-react"

export default function FeatureGrid() {
    return (
        <section id="features" className="py-10 md:py-12 relative z-10 scroll-mt-16">
            {/* Background ambient glow */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full bg-[#6366F1]/2 blur-[130px] pointer-events-none" />

            <div className="max-w-5xl mx-auto px-6 lg:px-8">

                {/* Section header */}
                <div className="text-center mb-8 animate-fade-in">
                    {/* Badge */}
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#6366F1]/25 bg-[#6366F1]/10 mb-5 text-[11px] text-[#A5B4FC] font-medium tracking-wide">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#6366F1]"></span>
                        everything in the room
                    </div>

                    <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white leading-tight tracking-tight mb-4 max-w-xl mx-auto">
                        Built to make studying actually work, not just look like a call
                    </h2>
                    <p className="text-xs sm:text-sm text-text-body/70 max-w-lg mx-auto leading-relaxed">
                        Every feature exists to solve one thing: turning a room full of people into a room that learns something.
                    </p>
                </div>

                {/* ── Grid Layout (Compact) ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">

                    {/* 1. Smart matching */}
                    <div className="rounded-xl border border-white/8 bg-[#12172A]/40 backdrop-blur-sm p-5 flex flex-col justify-between hover:border-[#EC4899]/30 hover:-translate-y-1 hover:shadow-[0_4px_30px_rgba(236,72,153,0.05)] transition-all duration-300 animate-fade-in [animation-delay:100ms]">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-8 h-8 rounded-lg bg-[#EC4899]/10 flex items-center justify-center">
                                    <Target className="w-4 h-4 text-[#EC4899]" />
                                </div>
                                <span className="text-[9px] font-bold tracking-wide uppercase px-2 py-0.5 rounded border border-[#FF8E72]/20 bg-[#FF8E72]/10 text-[#FF8E72]">
                                    matching agent
                                </span>
                            </div>
                            <h3 className="text-[15px] font-bold text-white mb-2">Smart matching</h3>
                            <p className="text-xs text-text-body/80 leading-relaxed mb-4">
                                Hard-filtered by subject, exam, and language, then ranked by embedding similarity on your study intent — so "intermediate calculus" and "AP Calc BC" find each other without a synonym table.
                            </p>
                        </div>

                        <div className="border border-white/5 bg-white/[0.02] rounded-lg p-3.5 flex flex-col gap-1">
                            <div className="flex items-center gap-2 text-[10px] text-white/70 font-mono">
                                <span className="w-1 h-1 rounded-full bg-[#FF8E72]"></span>
                                JEE Physics · Intermediate · 1hr
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-[#A5B4FC] font-mono">
                                <span className="w-1 h-1 rounded-full bg-[#6366F1]"></span>
                                matched · 94% intent fit
                            </div>
                        </div>
                    </div>

                    {/* 2. Grounded doubt solver */}
                    <div className="rounded-xl border border-white/8 bg-[#12172A]/40 backdrop-blur-sm p-5 flex flex-col justify-between hover:border-[#6366F1]/30 hover:-translate-y-1 hover:shadow-[0_4px_30px_rgba(99,102,241,0.05)] transition-all duration-300 animate-fade-in [animation-delay:100ms]">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-8 h-8 rounded-lg bg-[#6366F1]/10 flex items-center justify-center">
                                    <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
                                </div>
                                <span className="text-[9px] font-bold tracking-wide uppercase px-2 py-0.5 rounded border border-[#6366F1]/20 bg-[#6366F1]/10 text-[#A5B4FC]">
                                    RAG
                                </span>
                            </div>
                            <h3 className="text-[15px] font-bold text-white mb-2">Grounded doubt solver</h3>
                            <p className="text-xs text-text-body/80 leading-relaxed mb-4">
                                Upload your notes and every answer is retrieved from your material, not general LLM knowledge — so it never contradicts your textbook or your professor's notation.
                            </p>
                        </div>

                        <div className="border border-white/5 bg-white/[0.02] rounded-lg p-3.5 flex flex-col gap-2">
                            <div className="flex items-center gap-2 text-[10px] text-[#6EE7B7] font-mono">
                                <span className="w-1 h-1 rounded-full bg-[#10B981]"></span>
                                grounded · 1 source
                            </div>
                            <div className="inline-flex items-center gap-2 border border-white/10 bg-white/5 rounded-md px-2.5 py-1 text-[10px] text-white/70 font-mono self-start">
                                <span>📄</span>
                                rotational_mechanics.pdf · p.142
                            </div>
                        </div>
                    </div>

                    {/* 3. Auto session summary */}
                    <div className="rounded-xl border border-white/8 bg-[#12172A]/40 backdrop-blur-sm p-5 flex flex-col justify-between hover:border-[#F97316]/30 hover:-translate-y-1 hover:shadow-[0_4px_30px_rgba(249,115,22,0.05)] transition-all duration-300 animate-fade-in [animation-delay:150ms]">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-8 h-8 rounded-lg bg-[#F97316]/10 flex items-center justify-center">
                                    <FileText className="w-4 h-4 text-[#F97316]" />
                                </div>
                                <span className="text-[9px] font-bold tracking-wide uppercase px-2 py-0.5 rounded border border-[#8B5CF6]/20 bg-[#8B5CF6]/10 text-[#C7D2FE]">
                                    summary agent
                                </span>
                            </div>
                            <h3 className="text-[15px] font-bold text-white mb-2">Auto session summary</h3>
                            <p className="text-xs text-text-body/80 leading-relaxed mb-4">
                                The moment a session ends, topics covered, key concepts, and pending doubts are written down automatically — with a suggested plan for next time.
                            </p>
                        </div>

                        <div className="border border-white/5 bg-white/[0.02] rounded-lg p-3.5 flex flex-col gap-1">
                            <div className="flex items-center gap-2 text-[10px] text-white/70 font-mono">
                                <span className="w-1 h-1 rounded-full bg-[#FF8E72]"></span>
                                Covered: torque, moment of inertia
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-[#A5B4FC] font-mono">
                                <span className="w-1 h-1 rounded-full bg-[#6366F1]"></span>
                                Next: angular momentum
                            </div>
                        </div>
                    </div>

                    {/* 4. Honest analytics */}
                    <div className="rounded-xl border border-white/8 bg-[#12172A]/40 backdrop-blur-sm p-5 flex flex-col justify-between hover:border-[#10B981]/30 hover:-translate-y-1 hover:shadow-[0_4px_30px_rgba(16,185,129,0.05)] transition-all duration-300 animate-fade-in [animation-delay:150ms]">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-8 h-8 rounded-lg bg-[#10B981]/10 flex items-center justify-center">
                                    <BarChart2 className="w-4 h-4 text-[#10B981]" />
                                </div>
                                <span className="text-[9px] font-bold tracking-wide uppercase px-2 py-0.5 rounded border border-[#FF8E72]/20 bg-[#FF8E72]/10 text-[#FF8E72]">
                                    analytics
                                </span>
                            </div>
                            <h3 className="text-[15px] font-bold text-white mb-2">Honest analytics</h3>
                            <p className="text-xs text-text-body/80 leading-relaxed mb-4">
                                Real study hours and a weak-subject signal pulled straight from your doubt-solver history — not a vanity streak counter.
                            </p>
                        </div>

                        <div className="border border-white/5 bg-white/[0.02] rounded-lg p-3.5 flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-[9px] font-mono text-white/60 w-24">Rotational Mech.</span>
                                <div className="flex-1 h-1 rounded-full bg-white/5 overflow-hidden">
                                    <div className="h-full bg-red-500 rounded-full" style={{ width: "78%" }} />
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-[9px] font-mono text-white/60 w-24">Optics</span>
                                <div className="flex-1 h-1 rounded-full bg-white/5 overflow-hidden">
                                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: "31%" }} />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 5. Video, chat & whiteboard (Full Width) */}
                    <div className="md:col-span-2 rounded-xl border border-white/8 bg-[#12172A]/40 backdrop-blur-sm p-5 hover:border-indigo-500/30 hover:-translate-y-1 hover:shadow-[0_4px_30px_rgba(99,102,241,0.05)] transition-all duration-300 animate-fade-in [animation-delay:200ms]">
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                                <Video className="w-4 h-4 text-indigo-400" />
                            </div>
                            <span className="text-[9px] font-bold tracking-wide uppercase px-2 py-0.5 rounded border border-[#6366F1]/20 bg-[#6366F1]/10 text-[#A5B4FC]">
                                realtime
                            </span>
                        </div>
                        <h3 className="text-[15px] font-bold text-white mb-2">Video, chat &amp; whiteboard, actually in sync</h3>
                        <p className="text-xs text-text-body/80 leading-relaxed">
                            Mesh WebRTC video, live chat, and a shared canvas — all synced through the same realtime layer as everything else in the room, so nothing feels bolted on.
                        </p>
                    </div>

                    {/* 6. Reminders that check first */}
                    <div className="rounded-xl border border-white/8 bg-[#12172A]/40 backdrop-blur-sm p-5 flex flex-col justify-between hover:border-[#FF8E72]/30 hover:-translate-y-1 hover:shadow-[0_4px_30px_rgba(255,142,114,0.05)] transition-all duration-300 animate-fade-in [animation-delay:250ms]">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-8 h-8 rounded-lg bg-[#F5A623]/10 flex items-center justify-center">
                                    <AlarmClock className="w-4 h-4 text-[#FF8E72]" />
                                </div>
                                <span className="text-[9px] font-bold tracking-wide uppercase px-2 py-0.5 rounded border border-[#FF8E72]/20 bg-[#FF8E72]/10 text-[#FF8E72]">
                                    reminder agent
                                </span>
                            </div>
                            <h3 className="text-[15px] font-bold text-white mb-2">Reminders that check first</h3>
                            <p className="text-xs text-text-body/80 leading-relaxed">
                                Before notifying you, it checks whether the session is still on — a small but genuine agentic decision, not just a cron job firing blindly.
                            </p>
                        </div>
                    </div>

                    {/* 7. Knows when it doesn't know */}
                    <div className="rounded-xl border border-white/8 bg-[#12172A]/40 backdrop-blur-sm p-5 flex flex-col justify-between hover:border-red-500/30 hover:-translate-y-1 hover:shadow-[0_4px_30px_rgba(239,68,68,0.05)] transition-all duration-300 animate-fade-in [animation-delay:250ms]">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
                                    <ShieldAlert className="w-4 h-4 text-red-400" />
                                </div>
                                <span className="text-[9px] font-bold tracking-wide uppercase px-2 py-0.5 rounded border border-red-500/20 bg-red-500/10 text-red-400">
                                    guardrails
                                </span>
                            </div>
                            <h3 className="text-[15px] font-bold text-white mb-2">Knows when it doesn't know</h3>
                            <p className="text-xs text-text-body/80 leading-relaxed mb-4">
                                If nothing in your uploaded material is relevant, the doubt solver says so instead of guessing — no confident-sounding hallucinations.
                            </p>
                        </div>

                        <div className="border border-white/5 bg-white/[0.02] rounded-lg p-3">
                            <div className="flex items-center gap-2 text-[10px] text-white/40 font-mono">
                                <span className="w-1.5 h-1.5 rounded-full bg-white/20"></span>
                                no relevant material found
                            </div>
                        </div>
                    </div>

                </div>

                {/* ── Section CTA band (Compact) ── */}
                <div className="rounded-xl border border-white/8 bg-[#12172A]/70 backdrop-blur-sm px-6 py-10 text-center animate-fade-in [animation-delay:300ms] hover:border-[#FF8E72]/15 transition-all duration-300">
                    <h3 className="text-xl sm:text-2xl font-bold text-white mb-2 tracking-tight">
                        See it grounded in your own notes.
                    </h3>
                    <p className="text-xs text-text-body/60 mb-6">
                        Upload a PDF, ask it something, watch the citation land on the right page.
                    </p>
                    <Link href="/signup">
                        <button className="bg-[#FF8E72] hover:bg-[#FF7A5C] text-black text-xs sm:text-sm font-semibold px-8 py-4 rounded-xl flex items-center gap-2 mx-auto transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_30px_rgba(255,142,114,0.35)] active:scale-95">
                            Get started for free
                            <span className="transform group-hover:translate-x-1 transition-transform">→</span>
                        </button>
                    </Link>
                </div>

            </div>
        </section>
    )
}