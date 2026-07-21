"use client";

import React from 'react';

const SUGGESTIONS = [
  'Explain photosynthesis simply',
  'Solve this integral: ∫ x sin(x) dx',
  'Summarize this chapter on thermodynamics',
  'Why does SN1 favor tertiary carbons?',
];

export default function PromptChips({ onSelectChip }) {
  return (
    <div className="flex flex-wrap gap-2 justify-center select-none">
      {SUGGESTIONS.map((suggestion) => (
        <button
          key={suggestion}
          onClick={() => onSelectChip(suggestion)}
          className="rounded-full border border-[#2A2D33] bg-[#1D1D22]/40 hover:bg-[#1D1D22] hover:border-[#3A3D43] px-3.5 py-1.5 text-[11px] font-medium text-[#9E9B9A] hover:text-[#FDFDFD] transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}
