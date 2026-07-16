"use client"

import React, { useState } from "react"
import { Star, ChevronLeft, ChevronRight, Quote } from "lucide-react"

const testimonials = [
  {
    name: "Priya Sharma",
    role: "Medical Student, AIIMS",
    avatar: "PS",
    avatarColor: "bg-pink-500/15 text-pink-400",
    stars: 5,
    quote: "studyroom completely changed how I prepare for exams. The AI doubt solver saves me hours every week — it explains concepts better than most textbooks.",
  },
  {
    name: "Alex Chen",
    role: "CS Major, Stanford",
    avatar: "AC",
    avatarColor: "bg-cyan-500/15 text-cyan-400",
    stars: 5,
    quote: "The smart matching found me a study group that was perfect for my schedule. We've been going strong for 3 months now. Best study app I've used.",
  },
  {
    name: "Maria Garcia",
    role: "Law Student, NYU",
    avatar: "MG",
    avatarColor: "bg-brand-amber/15 text-brand-amber-light",
    stars: 5,
    quote: "I love the Pomodoro timer integration with the study rooms. Keeps everyone focused and accountable. My productivity has literally doubled.",
  },
  {
    name: "Raj Patel",
    role: "Engineering, IIT Delhi",
    avatar: "RP",
    avatarColor: "bg-green-500/15 text-green-400",
    stars: 5,
    quote: "The analytics dashboard is incredible — I can see exactly where my time goes and which subjects need more attention. Data-driven studying is the way.",
  },
  {
    name: "Sophie Williams",
    role: "MBA Student, Wharton",
    avatar: "SW",
    avatarColor: "bg-brand-violet/15 text-brand-violet-light",
    stars: 5,
    quote: "The whiteboard feature is so clutch for group case studies. Being able to diagram ideas together in real-time while video chatting is a game-changer.",
  },
]

export default function Testimonials() {
  const [currentIndex, setCurrentIndex] = useState(0)

  const visibleCount = typeof window !== "undefined" && window.innerWidth >= 768 ? 3 : 1
  const maxIndex = testimonials.length - visibleCount

  const prev = () => setCurrentIndex((i) => Math.max(0, i - 1))
  const next = () => setCurrentIndex((i) => Math.min(maxIndex, i + 1))

  return (
    <section id="testimonials" className="py-20 md:py-28 relative overflow-hidden">
      <div className="absolute right-0 top-0 w-[300px] h-[300px] rounded-full bg-brand-violet/3 blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-xs font-semibold tracking-widest uppercase text-brand-amber mb-3 block">
            Testimonials
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-text-heading mb-4 tracking-tight">
            Loved by <span className="text-brand-amber-light">students worldwide</span>
          </h2>
          <p className="text-text-body leading-relaxed">
            Don't just take our word for it — hear from students who transformed their study habits.
          </p>
        </div>

        {/* Carousel */}
        <div className="relative">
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
                  <div className="rounded-xl border border-white/8 bg-surface/60 p-6 h-full flex flex-col hover:border-white/15 transition-all duration-300">
                    {/* Quote icon */}
                    <Quote className="w-6 h-6 text-brand-amber/20 mb-4 flex-shrink-0" />

                    {/* Quote text */}
                    <p className="text-[13.5px] text-text-body leading-relaxed mb-6 flex-1">
                      "{t.quote}"
                    </p>

                    {/* Stars */}
                    <div className="flex gap-0.5 mb-4">
                      {Array.from({ length: t.stars }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 text-brand-amber fill-brand-amber" />
                      ))}
                    </div>

                    {/* Author */}
                    <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                      <div className={`w-9 h-9 rounded-full ${t.avatarColor} flex items-center justify-center text-xs font-bold select-none`}>
                        {t.avatar}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-white">{t.name}</div>
                        <div className="text-[11px] text-text-body/60">{t.role}</div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Navigation arrows */}
          <div className="flex items-center justify-center gap-3 mt-8">
            <button
              onClick={prev}
              disabled={currentIndex === 0}
              className="w-9 h-9 rounded-lg border border-white/8 bg-surface flex items-center justify-center text-text-body hover:text-white hover:border-white/15 transition-all disabled:opacity-30 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex gap-1.5">
              {testimonials.map((_, i) => (
                <div
                  key={i}
                  className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                    i === currentIndex ? "bg-brand-amber w-4" : "bg-white/15"
                  }`}
                />
              ))}
            </div>
            <button
              onClick={next}
              disabled={currentIndex >= maxIndex}
              className="w-9 h-9 rounded-lg border border-white/8 bg-surface flex items-center justify-center text-text-body hover:text-white hover:border-white/15 transition-all disabled:opacity-30 disabled:pointer-events-none"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
