import React from 'react';
import { ChevronDown, GraduationCap } from 'lucide-react';

export default function SubjectModeSelector({ value = 'General', onChange }) {
  const options = ['General', 'Mathematics', 'Physics', 'Chemistry', 'Computer Science'];

  return (
    <div className="relative inline-flex items-center">
      <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none select-none">
        <GraduationCap className="h-3.5 w-3.5 text-[#B36357]" />
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-[#1D1D22] hover:bg-[#232328] border border-[#2A2D33] rounded-full pl-8 pr-7 py-1 text-[10px] font-bold text-[#FDFDFD] uppercase tracking-wider cursor-pointer outline-none hover:border-[#3A3D43] focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150"
      >
        {options.map((opt) => (
          <option key={opt} value={opt} className="bg-[#1D1D22] text-[#FDFDFD] text-xs normal-case">
            {opt}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-[#737171] pointer-events-none" />
    </div>
  );
}
