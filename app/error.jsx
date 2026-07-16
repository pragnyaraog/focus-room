"use client"

import React, { useEffect } from "react"

export default function ErrorBoundary({ error, reset }) {
  useEffect(() => {
    console.error("System Error: ", error)
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-4">
      <h2 className="text-xl font-semibold text-white mb-4">Something went wrong!</h2>
      <button
        onClick={() => reset()}
        className="px-4 py-2 bg-brand-amber text-[#0A0E1A] font-semibold text-sm rounded-lg hover:bg-brand-amber-light transition-all"
      >
        Try again
      </button>
    </div>
  )
}
