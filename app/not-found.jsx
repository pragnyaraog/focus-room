import React from "react"
import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <h2 className="text-2xl font-bold text-white mb-2">Page Not Found</h2>
      <p className="text-sm text-text-body mb-6">The page you are looking for does not exist or has been moved.</p>
      <Link 
        href="/dashboard"
        className="px-4 py-2 bg-brand-amber text-[#0A0E1A] font-semibold text-sm rounded-lg hover:bg-brand-amber-light transition-all"
      >
        Go to Dashboard
      </Link>
    </div>
  )
}
