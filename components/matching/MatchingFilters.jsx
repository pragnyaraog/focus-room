import React from 'react';
import { Search, ChevronDown } from 'lucide-react';

export default function MatchingFilters({
  query,
  setQuery,
  subject,
  setSubject,
  status,
  setStatus,
  subjectOptions = [],
  statusOptions = [],
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-8">
      {/* Search Bar */}
      <div className="relative flex-1">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737171]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search recommended students by name..."
          className="w-full bg-[#1D1D22] border border-[#2A2D33] rounded-lg pl-10 pr-4 py-2.5 text-xs text-[#FDFDFD] placeholder:text-[#737171] outline-none focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150"
        />
      </div>

      {/* Subject Select Filter */}
      <div className="relative min-w-[160px]">
        <select
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full appearance-none bg-[#1D1D22] border border-[#2A2D33] rounded-lg pl-4 pr-10 py-2.5 text-xs text-[#FDFDFD] cursor-pointer outline-none hover:border-[#3A3D43] focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150 font-semibold"
        >
          {subjectOptions.map((opt) => (
            <option key={opt} value={opt} className="bg-[#1D1D22] text-[#FDFDFD]">
              {opt}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737171] pointer-events-none" />
      </div>

      {/* Status Select Filter */}
      <div className="relative min-w-[130px]">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-full appearance-none bg-[#1D1D22] border border-[#2A2D33] rounded-lg pl-4 pr-10 py-2.5 text-xs text-[#FDFDFD] cursor-pointer outline-none hover:border-[#3A3D43] focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150 font-semibold"
        >
          {statusOptions.map((opt) => (
            <option key={opt} value={opt} className="bg-[#1D1D22] text-[#FDFDFD]">
              {opt}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737171] pointer-events-none" />
      </div>
    </div>
  );
}
