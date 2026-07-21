"use client";

import React from 'react';
import { Search, X } from 'lucide-react';

export default function NoteSearch({ value, onChange }) {
  return (
    <div className="relative flex-1 max-w-md w-full">
      <Search className="w-4 h-4 text-[#737171] absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search your notes..."
        className="w-full bg-[#1D1D22] border border-[#2A2D33] rounded-lg pl-9 pr-8 py-1.5 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors"
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-white/[0.06] text-[#737171] hover:text-[#FDFDFD]"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
