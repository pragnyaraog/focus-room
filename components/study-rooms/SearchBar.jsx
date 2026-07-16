import React from 'react';
import { Search } from 'lucide-react';

export default function SearchBar({ value, onChange }) {
  return (
    <div className="relative w-full md:w-80 lg:w-96">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <Search className="h-4 w-4 text-ink-muted" />
      </div>
      <input
        type="text"
        className="block w-full pl-10 pr-3 py-2 border border-[#2A2D33] rounded-lg leading-5 bg-surface text-ink placeholder-ink-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors sm:text-sm"
        placeholder="Search rooms, subjects, or hosts..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
