import React from 'react';
import { ArrowRight, BookOpen, Sparkles } from 'lucide-react';

export default function MarketingPage() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center max-w-4xl mx-auto">
      {/* Sparkle Tagline */}
      <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/25 rounded-full text-xs font-semibold text-amber-500 mb-6 tracking-wide animate-pulse">
        <Sparkles className="w-3.5 h-3.5" />
        Now live: Next.js 15 Study Rooms
      </div>

      {/* Main title */}
      <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight leading-none max-w-2xl">
        Collaborative study spaces <br />
        <span className="bg-clip-text text-transparent bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600">
          supercharged by AI.
        </span>
      </h1>

      {/* Description */}
      <p className="mt-6 text-sm sm:text-base text-slate-400 max-w-lg leading-relaxed">
        Join virtual rooms with peers, resolve complex homework problems instantly using RAG models, and match with ideal partners.
      </p>

      {/* Primary Action Button */}
      <div className="mt-10">
        <a
          href="/dashboard"
          className="px-6 py-3.5 bg-amber-500 hover:bg-amber-400 text-[#0A0E1A] text-sm font-bold rounded-xl transition-all duration-150 shadow-lg shadow-amber-500/20 flex items-center gap-2 hover:-translate-y-0.5"
        >
          Enter Dashboard
          <ArrowRight className="w-4.5 h-4.5" />
        </a>
      </div>
    </div>
  );
}
