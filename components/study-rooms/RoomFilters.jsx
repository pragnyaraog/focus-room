import React from 'react';
import { filterOptions } from './data/study-rooms-data';
import { ChevronDown } from 'lucide-react';

export default function RoomFilters({ filters, setFilters }) {
  
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="flex flex-wrap gap-3 mb-6">
      {/* Subject Filter */}
      <div className="relative">
        <select
          className="appearance-none bg-surface border border-[#2A2D33] text-ink text-sm rounded-lg pl-3 pr-8 py-2 hover:border-[#3A3D43] focus:outline-none focus:border-accent cursor-pointer transition-colors"
          value={filters.subject || filterOptions.subjects[0]}
          onChange={(e) => handleFilterChange('subject', e.target.value)}
        >
          {filterOptions.subjects.map(subject => (
            <option key={subject} value={subject}>{subject}</option>
          ))}
        </select>
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted pointer-events-none" />
      </div>

      {/* Difficulty Filter */}
      <div className="relative">
        <select
          className="appearance-none bg-surface border border-[#2A2D33] text-ink text-sm rounded-lg pl-3 pr-8 py-2 hover:border-[#3A3D43] focus:outline-none focus:border-accent cursor-pointer transition-colors"
          value={filters.difficulty || filterOptions.difficulties[0]}
          onChange={(e) => handleFilterChange('difficulty', e.target.value)}
        >
          {filterOptions.difficulties.map(diff => (
            <option key={diff} value={diff}>{diff}</option>
          ))}
        </select>
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted pointer-events-none" />
      </div>

      {/* Language Filter */}
      <div className="relative">
        <select
          className="appearance-none bg-surface border border-[#2A2D33] text-ink text-sm rounded-lg pl-3 pr-8 py-2 hover:border-[#3A3D43] focus:outline-none focus:border-accent cursor-pointer transition-colors"
          value={filters.language || filterOptions.languages[0]}
          onChange={(e) => handleFilterChange('language', e.target.value)}
        >
          {filterOptions.languages.map(lang => (
            <option key={lang} value={lang}>{lang}</option>
          ))}
        </select>
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted pointer-events-none" />
      </div>
    </div>
  );
}
