import React from "react"
import Link from "next/link"

const steps = [
  {
    number: 1,
    title: "Tell us what you're studying",
    description:
      "Subject, exam, skill level, and how long you want to study — takes under a minute.",
    badge: (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 text-[11px] text-white/80 font-mono">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF8E72] flex-shrink-0"></span>
          JEE Physics
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-white/80 font-mono">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF8E72] flex-shrink-0"></span>
          Intermediate · 1hr
        </div>
      </div>
    ),
  },
  {
    number: 2,
    title: "Get matched instantly",
    description:
      "We rank waiting students by subject, exam, and how close their goals are to yours — not just who's online.",
    badge: (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6366F1]/20 border border-[#6366F1]/20 text-[11px] text-[#A5B4FC] font-mono font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-[#6366F1]"></span>
        matched · 94% intent fit
      </div>
    ),
  },
  {
    number: 3,
    title: "Drop in your notes",
    description:
      "Upload the PDF, slides, or notes your group is actually using — this becomes the AI's source of truth for the room.",
    badge: (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/20 text-[11px] text-[#6EE7B7] font-mono font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
        rotational_mechanics.pdf · ready
      </div>
    ),
  },
  {
    number: 4,
    title: "Ask, get grounded answers",
    description:
      "Every answer cites the exact page it came from — no generic AI guesses, no contradicting your professor's notation.",
    badge: (
      <div className="flex flex-col gap-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6366F1]/20 border border-[#6366F1]/20 text-[11px] text-[#A5B4FC] font-mono font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-[#6366F1]"></span>
          grounded · 1 source
        </div>
        <div className="flex items-center gap-2 border border-white/10 bg-white/5 rounded-lg px-3 py-1.5 text-[11px] text-white/70 font-mono">
          <span>📄</span>
          rotational_mechanics.pdf · p.142
        </div>
      </div>
    ),
  },
  {
    number: 5,
    title: "Leave with a plan, not a blank page",
    description:
      "Session ends → topics covered, pending doubts, and a suggested next plan get saved automatically for next time.",
    badge: (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-white/70 font-mono font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-[#FF8E72]"></span>
        Next: torque &amp; angular momentum
      </div>
    ),
  },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20 md:py-28 relative z-10">
      <div className="max-w-4xl mx-auto px-6 lg:px-8">

        {/* Section header */}
        <div className="text-center mb-16">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#6366F1]/25 bg-[#6366F1]/10 mb-6 text-[11px] text-[#A5B4FC] font-medium tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-[#6366F1]"></span>
            from empty call to real session
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white leading-tight tracking-tight mb-5">
            How studyroom actually works
          </h2>
          <p className="text-sm sm:text-base text-text-body/70 max-w-xl mx-auto leading-relaxed">
            Five steps, no manual searching for a partner, no re-explaining your notes.
            Here's what happens between signing up and finishing a session.
          </p>
        </div>

        {/* Steps */}
        <div className="flex flex-col gap-0">
          {steps.map((step, idx) => (
            <div key={step.number} className="relative flex gap-6 items-stretch">
              {/* Left: number circle + connector line */}
              <div className="flex flex-col items-center flex-shrink-0 w-10">
                {/* Circle */}
                <div className="w-10 h-10 rounded-full bg-[#12172A] border border-[#FF8E72]/30 flex items-center justify-center flex-shrink-0 z-10">
                  <span className="text-[13px] font-bold text-[#FF8E72]">{step.number}</span>
                </div>
                {/* Connector line (skip for last) */}
                {idx < steps.length - 1 && (
                  <div className="flex-1 w-px bg-white/[0.07] mt-1 mb-1" />
                )}
              </div>

              {/* Right: Card */}
              <div className={`flex-1 ${idx < steps.length - 1 ? "mb-3" : ""}`}>
                <div className="rounded-2xl border border-white/8 bg-[#12172A]/70 backdrop-blur-sm p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
                  {/* Text */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[15px] sm:text-base font-bold text-white mb-1.5 tracking-tight">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-text-body/70 leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                  {/* Badge */}
                  <div className="flex-shrink-0 sm:text-right">
                    {step.badge}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* CTA Card */}
        <div className="mt-14 rounded-2xl border border-white/8 bg-[#12172A]/70 backdrop-blur-sm px-8 py-12 text-center">
          <h3 className="text-2xl sm:text-3xl font-bold text-white mb-3 tracking-tight">
            That's it — no setup calls, no manual matching.
          </h3>
          <p className="text-sm text-text-body/60 mb-8">
            Free to start. Your first grounded answer is minutes away.
          </p>
          <Link href="/signup">
            <button className="bg-[#FF8E72] hover:bg-[#FF7A5C] text-black text-sm font-bold px-8 py-3.5 rounded-full flex items-center gap-2 mx-auto transition-all duration-200 active:scale-[0.98]">
              Start studying free
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </button>
          </Link>
        </div>

      </div>
    </section>
  )
}
