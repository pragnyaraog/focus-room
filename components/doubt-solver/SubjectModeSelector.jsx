import React from 'react';
import { GraduationCap } from 'lucide-react';

export default function SubjectModeSelector({ value = '', onChange }) {
  return (
    <div className="relative inline-flex items-center">
      <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none select-none">
        <GraduationCap className="h-3.5 w-3.5 text-[#B36357]" />
      </div>
      <input
        aria-label="Subject or topic (optional)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={100}
        placeholder="Subject or topic"
        className="w-36 bg-[#1D1D22] hover:bg-[#232328] border border-[#2A2D33] rounded-full pl-8 pr-3 py-1 text-[10px] font-bold text-[#FDFDFD] tracking-wide outline-none hover:border-[#3A3D43] focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150 placeholder:normal-case placeholder:font-medium"
      />
    </div>
  );
}
