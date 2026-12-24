import React from 'react';
import { HelpCircle, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-transparent text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-full bg-slate-800/60 border border-white/[0.06] flex items-center justify-center mb-6">
        <HelpCircle className="w-8 h-8 text-slate-400" />
      </div>

      <h2 className="text-xl font-bold tracking-tight text-slate-50">
        Page not found
      </h2>
      
      <p className="text-xs text-slate-400 mt-2 max-w-sm leading-relaxed">
        The page you are looking for doesn't exist or has been moved to a new path.
      </p>

      <a
        href="/dashboard"
        className="mt-6 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#0A0E1A] text-xs font-bold rounded-xl transition-all duration-150 flex items-center gap-1.5 shadow-md shadow-amber-500/10"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Dashboard
      </a>
    </div>
  );
}
