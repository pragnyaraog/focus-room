"use client"

import React, { useState, useEffect } from "react"
import { Star, ChevronLeft, ChevronRight } from "lucide-react"

const testimonials = [
    {
        name: "Priya Sharma",
        role: "Medical Student, AIIMS",
        avatar: "PS",
        avatarColor: "bg-pink-500/15 text-pink-400",
        stars: 5,
        quote: "AI FocusRoom completely changed how I prepare for exams. The AI doubt solver saves me hours every week — it explains concepts better than most textbooks.",
        date: "2026-07-01",
        source: "Review from AI FocusRoom"
    },
    {
        name: "Alex Chen",
        role: "CS Major, Stanford",
        avatar: "AC",
        avatarColor: "bg-cyan-500/15 text-cyan-400",
        stars: 5,
        quote: "The smart matching found me a study group that was perfect for my schedule. We've been going strong for 3 months now. Best study app I've used.",
        date: "2026-06-18",
        source: "Review from AI FocusRoom"
    },
    {
        name: "Maria Garcia",
        role: "Law Student, NYU",
        avatar: "MG",
        avatarColor: "bg-brand-amber/15 text-brand-amber-light",
        stars: 5,
        quote: "I love the Pomodoro timer integration with the study rooms. Keeps everyone focused and accountable. My productivity has literally doubled.",
        date: "2026-06-25",
        source: "Review from AI FocusRoom"
    },
    {
        name: "Raj Patel",
        role: "Engineering, IIT Delhi",
        avatar: "RP",
        avatarColor: "bg-green-500/15 text-green-400",
        stars: 5,
        quote: "The analytics dashboard is incredible — I can see exactly where my time goes and which subjects need more attention. Data-driven studying is the way.",
        date: "2026-07-10",
        source: "Review from AI FocusRoom"
    },
    {
        name: "Sophie Williams",
        role: "MBA Student, Wharton",
        avatar: "SW",
        avatarColor: "bg-brand-violet/15 text-brand-violet-light",
        stars: 5,
        quote: "The whiteboard feature is so clutch for group case studies. Being able to diagram ideas together in real-time while video chatting is a game-changer.",
        date: "2026-07-12",
        source: "Review from AI FocusRoom"
    },
]

export default function Testimonials() {
    const [currentIndex, setCurrentIndex] = useState(0)
    // Default to 1 (mobile) for SSR — updated after mount to avoid hydration mismatch
    const [visibleCount, setVisibleCount] = useState(1)

    useEffect(() => {
        const update = () => setVisibleCount(window.innerWidth >= 768 ? 3 : 1)
        update()
        window.addEventListener("resize", update)
        return () => window.removeEventListener("resize", update)
    }, [])

    const maxIndex = Math.max(0, testimonials.length - visibleCount)

    const prev = () => setCurrentIndex((i) => Math.max(0, i - 1))
    const next = () => setCurrentIndex((i) => Math.min(maxIndex, i + 1))

    // Clamp currentIndex when visibleCount changes
    useEffect(() => {
        setCurrentIndex((i) => Math.min(i, maxIndex))
    }, [maxIndex])

    return (
        <section id="testimonials" className="py-10 md:py-14 bg-transparent relative overflow-hidden">
            {/* Background ambient glow */}
            <div className="absolute right-0 top-0 w-[300px] h-[300px] rounded-full bg-brand-violet/3 blur-[120px] pointer-events-none" />

            <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">

                {/* Section header */}
                <div className="text-center max-w-2xl mx-auto mb-10">
                    <span className="text-xs font-semibold tracking-widest uppercase text-[#F59E0B] mb-2.5 block">
                        Testimonials
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-bold text-text-heading mb-3 tracking-tight">
                        Loved by <span className="text-[#FBBF24]">students worldwide</span>
                    </h2>
                    <p className="text-text-body leading-relaxed text-sm">
                        Don't just take our word for it — hear from students who transformed their study habits.
                    </p>
                </div>

                {/* Carousel with side chevrons */}
                <div className="relative max-w-6xl mx-auto px-4 md:px-8">

                    {/* Left floating navigation chevron */}
                    <button
                        onClick={prev}
                        disabled={currentIndex === 0}
                        className="absolute -left-2 md:left-0 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full border border-white/10 bg-zinc-950/90 backdrop-blur-md flex items-center justify-center text-text-body hover:text-white hover:border-white/20 transition-all shadow-xl disabled:opacity-0 disabled:pointer-events-none"
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </button>

                    {/* Cards Slider wrapper */}
                    <div className="overflow-hidden">
                        <div
                            className="flex gap-5 transition-transform duration-500 ease-out"
                            style={{ transform: `translateX(-${currentIndex * (100 / visibleCount + 1.5)}%)` }}
                        >
                            {testimonials.map((t) => (
                                <div
                                    key={t.name}
                                    className="min-w-full md:min-w-[calc(33.333%-14px)] flex-shrink-0"
                                >
                                    {/* Testimonial Card centered structure */}
                                    <div className="rounded-xl border border-white/8 bg-zinc-950/80 p-8 h-full flex flex-col items-center text-center hover:border-white/15 transition-all duration-300 relative">

                                        {/* User Name */}
                                        <h3 className="text-base font-bold text-white tracking-tight">{t.name}</h3>

                                        {/* Small horizontal accent line under user name */}
                                        <div className="w-8 border-b-2 border-[#F59E0B]/40 my-3"></div>

                                        {/* Stars */}
                                        <div className="flex gap-0.5 mb-2 justify-center">
                                            {Array.from({ length: t.stars }).map((_, i) => (
                                                <Star key={i} className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                                            ))}
                                        </div>

                                        {/* Subtitle / Date & Source */}
                                        <span className="text-[10px] text-text-body/45 font-mono tracking-wide mb-4">
                                            {t.date} | {t.source}
                                        </span>

                                        {/* Review text */}
                                        <p className="text-[13px] text-text-body/80 leading-relaxed max-w-[240px]">
                                            &ldquo;{t.quote}&rdquo;
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Right floating navigation chevron */}
                    <button
                        onClick={next}
                        disabled={currentIndex >= maxIndex}
                        className="absolute -right-2 md:right-0 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full border border-white/10 bg-zinc-950/90 backdrop-blur-md flex items-center justify-center text-text-body hover:text-white hover:border-white/20 transition-all shadow-xl disabled:opacity-0 disabled:pointer-events-none"
                    >
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>

                {/* Carousel Page dots */}
                <div className="flex gap-1.5 justify-center mt-6">
                    {Array.from({ length: maxIndex + 1 }).map((_, i) => (
                        <button
                            key={i}
                            onClick={() => setCurrentIndex(i)}
                            className={`h-1.5 rounded-full transition-all duration-300 ${i === currentIndex ? "bg-[#F59E0B] w-4" : "w-1.5 bg-white/15"}`}
                            aria-label={`Go to slide ${i + 1}`}
                        />
                    ))}
                </div>
            </div>
        </section>
    )
}