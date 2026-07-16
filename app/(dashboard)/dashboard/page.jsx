import React from "react"

export default function DashboardPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 animate-in fade-in-50 slide-in-from-bottom-2 duration-300">
      <div className="w-12 h-12 rounded-xl bg-brand-amber/10 border border-brand-amber/20 flex items-center justify-center mb-4">
        <span className="text-xl font-bold text-brand-amber-light">SR</span>
      </div>
      <h2 className="text-2xl md:text-3xl font-bold text-text-heading tracking-wide">
        Dashboard
      </h2>
      <p className="text-text-body mt-2 text-sm max-w-sm">
        Welcome to your studyroom dashboard. Select study rooms, doubt solver, or AI matching from the sidebar to begin.
      </p>
    </div>
  )
}
