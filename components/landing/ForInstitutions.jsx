"use client"

import React, { useState } from "react"
import Link from "next/link"

const cohortData = [
    { subject: "Rotational Mechanics", pct: 78, color: "bg-red-500" },
    { subject: "Thermodynamics", pct: 54, color: "bg-amber-400" },
    { subject: "Optics", pct: 31, color: "bg-emerald-500" },
    { subject: "Electrostatics", pct: 22, color: "bg-emerald-500" },
]

const features = [
    {
        emoji: "🏫",
        title: "Bulk onboarding",
        description:
            "Roster import, batch codes, and instructor accounts — students join with one code, no individual setup.",
    },
    {
        emoji: "🎨",
        title: "Shared syllabus grounding",
        description:
            "Instructors upload once; every room in the batch answers doubts from the same approved material.",
    },
    {
        emoji: "📊",
        title: "Cohort-level analytics",
        description:
            "See which topics the whole batch is struggling with, not just one student's dashboard.",
    },
]

export default function ForInstitutions() {
    const [formData, setFormData] = useState({
        institution: "",
        role: "",
        email: "",
        batchSize: "Under 50 students",
        message: "",
    })
    const [submitted, setSubmitted] = useState(false)

    const handleSubmit = (e) => {
        e.preventDefault()
        setSubmitted(true)
    }

    return (
        <div className="grid-bg">

            {/* ── HERO ── */}
            <section className="pt-32 pb-16 md:pt-40 md:pb-24 relative overflow-hidden">
                {/* Ambient glows */}
                <div className="absolute top-0 left-1/4 w-[600px] h-[400px] rounded-full bg-[#FF8E72]/4 blur-[130px] pointer-events-none" />
                <div className="absolute top-20 right-1/4 w-[500px] h-[400px] rounded-full bg-[#6366F1]/4 blur-[120px] pointer-events-none" />

                <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">

                        {/* Left */}
                        <div className="lg:col-span-7">
                            {/* Badge */}
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#FF8E72]/25 bg-[#FF8E72]/8 mb-6 text-[11px] text-[#FF8E72] font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#FF8E72] flex-shrink-0" />
                                for colleges &amp; coaching institutes
                            </div>

                            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-[1.08] tracking-tight mb-6">
                                Give every classroom a room that already knows the syllabus.
                            </h1>

                            <p className="text-base sm:text-lg text-[#8B94A7] max-w-lg leading-relaxed mb-8">
                                Roll studyroom out to a batch or an entire institute — instructors upload the material once, and every study room in the cohort is grounded in it.
                            </p>

                            <div className="flex flex-wrap gap-4">
                                <a href="#contact-form">
                                    <button className="bg-[#FF8E72] hover:bg-[#FF7A5C] text-black text-sm font-bold px-6 py-3 rounded-lg flex items-center gap-2 transition-all duration-200 active:scale-[0.98]">
                                        Book a demo
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                                        </svg>
                                    </button>
                                </a>
                                <button className="border border-white/15 bg-white/5 hover:bg-white/10 text-white text-sm font-medium px-6 py-3 rounded-lg transition-all duration-200">
                                    Download one-pager
                                </button>
                            </div>
                        </div>

                        {/* Right: Cohort report card */}
                        <div className="lg:col-span-5">
                            <div className="rounded-2xl border border-white/10 bg-[#12172A]/80 backdrop-blur-sm p-6 shadow-2xl">
                                <div className="flex items-center justify-between mb-6">
                                    <span className="text-sm font-semibold text-white">Cohort weak-subject report</span>
                                    <span className="text-[11px] text-[#8B94A7]/50 font-mono">JEE Batch · 2026</span>
                                </div>
                                <div className="flex flex-col gap-4">
                                    {cohortData.map((item) => (
                                        <div key={item.subject} className="flex items-center gap-3">
                                            <span className="text-[12px] text-white/70 w-40 flex-shrink-0">{item.subject}</span>
                                            <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${item.color}`}
                                                    style={{ width: `${item.pct}%` }}
                                                />
                                            </div>
                                            <span className="text-[11px] text-[#8B94A7]/50 font-mono w-8 text-right">{item.pct}%</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            </section>

            {/* ── 3-COLUMN FEATURES ── */}
            <section className="pb-16 relative z-10">
                <div className="max-w-7xl mx-auto px-6 lg:px-8">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                        {features.map((feat) => (
                            <div
                                key={feat.title}
                                className="rounded-2xl border border-white/8 bg-[#12172A]/50 p-6 hover:border-white/12 transition-all duration-300"
                            >
                                <div className="text-2xl mb-4">{feat.emoji}</div>
                                <h3 className="text-sm font-bold text-white mb-2">{feat.title}</h3>
                                <p className="text-[13px] text-[#8B94A7]/80 leading-relaxed">{feat.description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── DEMO REQUEST SECTION ── */}
            <section id="contact-form" className="py-20 relative z-10">
                <div className="max-w-7xl mx-auto px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">

                        {/* Left info */}
                        <div className="lg:col-span-5">
                            {/* Badge */}
                            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-[#FF8E72]/20 bg-[#FF8E72]/8 mb-6 text-[11px] text-[#FF8E72] font-mono font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#FF8E72]" />
                                request access
                            </div>

                            <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight tracking-tight mb-4">
                                Talk to us about your batch
                            </h2>
                            <p className="text-sm text-[#8B94A7]/80 leading-relaxed mb-8">
                                We'll set up a short call, show the cohort dashboard, and get your first batch running within a week.
                            </p>

                            <ul className="flex flex-col gap-3">
                                {[
                                    "No cost to pilot with one batch",
                                    "Your material never leaves your institute's room",
                                    "Works alongside your existing LMS",
                                ].map((item) => (
                                    <li key={item} className="flex items-center gap-2.5 text-sm text-white/80">
                                        <svg className="w-4 h-4 text-[#FF8E72] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                        </svg>
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Right form */}
                        <div className="lg:col-span-7">
                            {submitted ? (
                                <div className="rounded-2xl border border-white/8 bg-[#12172A]/70 p-10 text-center">
                                    <div className="text-4xl mb-4">🎉</div>
                                    <h3 className="text-xl font-bold text-white mb-2">Request received!</h3>
                                    <p className="text-sm text-[#8B94A7]/70">We'll reach out within 24 hours to schedule your demo.</p>
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-white/8 bg-[#12172A]/70 p-6 sm:p-8">
                                    <form onSubmit={handleSubmit} className="flex flex-col gap-5">

                                        {/* Row 1 */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-xs font-medium text-white/60">Institution name</label>
                                                <input
                                                    type="text"
                                                    placeholder="Sunrise Coaching Center"
                                                    value={formData.institution}
                                                    onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                                                    className="h-11 px-4 rounded-xl border border-white/8 bg-[#0A0E1A]/70 text-white text-sm placeholder:text-[#8B94A7]/35 focus:outline-none focus:border-[#FF8E72]/40 transition-colors"
                                                />
                                            </div>
                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-xs font-medium text-white/60">Your role</label>
                                                <input
                                                    type="text"
                                                    placeholder="Academic Director"
                                                    value={formData.role}
                                                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                                    className="h-11 px-4 rounded-xl border border-white/8 bg-[#0A0E1A]/70 text-white text-sm placeholder:text-[#8B94A7]/35 focus:outline-none focus:border-[#FF8E72]/40 transition-colors"
                                                />
                                            </div>
                                        </div>

                                        {/* Row 2 */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-xs font-medium text-white/60">Work email</label>
                                                <input
                                                    type="email"
                                                    placeholder="you@institute.edu"
                                                    value={formData.email}
                                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                                    className="h-11 px-4 rounded-xl border border-white/8 bg-[#0A0E1A]/70 text-white text-sm placeholder:text-[#8B94A7]/35 focus:outline-none focus:border-[#FF8E72]/40 transition-colors"
                                                />
                                            </div>
                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-xs font-medium text-white/60">Batch size</label>
                                                <div className="relative">
                                                    <select
                                                        value={formData.batchSize}
                                                        onChange={(e) => setFormData({ ...formData, batchSize: e.target.value })}
                                                        className="w-full h-11 px-4 pr-10 rounded-xl border border-white/8 bg-[#0A0E1A]/70 text-white text-sm appearance-none focus:outline-none focus:border-[#FF8E72]/40 transition-colors cursor-pointer"
                                                    >
                                                        <option>Under 50 students</option>
                                                        <option>50–200 students</option>
                                                        <option>200–500 students</option>
                                                        <option>500+ students</option>
                                                    </select>
                                                    <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B94A7]/40 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                                    </svg>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Row 3 */}
                                        <div className="flex flex-col gap-1.5">
                                            <label className="text-xs font-medium text-white/60">Anything specific you're solving for?</label>
                                            <textarea
                                                rows={3}
                                                placeholder="e.g. tracking which topics our JEE batch is weak on"
                                                value={formData.message}
                                                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                                className="px-4 py-3 rounded-xl border border-white/8 bg-[#0A0E1A]/70 text-white text-sm placeholder:text-[#8B94A7]/35 focus:outline-none focus:border-[#FF8E72]/40 transition-colors resize-none"
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            className="w-full h-12 mt-1 rounded-xl bg-[#FF8E72] hover:bg-[#FF7A5C] text-black font-bold text-sm flex items-center justify-center transition-all duration-200 active:scale-[0.98]"
                                        >
                                            Request a demo
                                        </button>
                                    </form>
                                </div>
                            )}
                        </div>

                    </div>
                </div>
            </section>

        </div>
    )
}