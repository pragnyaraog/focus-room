'use client';

import React, { useEffect } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function RootError({ error, reset }) {
  useEffect(() => {
    // Log the error to an analytics or error tracking service
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-transparent text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-6">
        <AlertCircle className="w-8 h-8 text-red-500 animate-pulse" />
      </div>

      <h2 className="text-xl font-bold tracking-tight text-slate-50">
        Something went wrong
      </h2>
      
      <p className="text-xs text-slate-400 mt-2 max-w-sm leading-relaxed">
        An unexpected error occurred while loading this page. Please try refreshing or contact support if the issue persists.
      </p>

      <button
        onClick={() => reset()}
        className="mt-6 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#0A0E1A] text-xs font-bold rounded-xl transition-all duration-150 flex items-center gap-1.5 shadow-md shadow-amber-500/10"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Try again
      </button>
    </div>
  );
}
