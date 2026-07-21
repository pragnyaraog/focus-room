"use client";

import React, { useState } from 'react';
import { Plus, CalendarDays } from 'lucide-react';

export default function TaskQuickAdd({ onQuickAdd, onOpenFullModal }) {
  const [title, setTitle] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onQuickAdd(title.trim());
    setTitle('');
  };

  return (
    <div className="space-y-2">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Quick add a study task..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg pl-3 pr-9 py-2 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#737171] hover:text-[#B36357] disabled:opacity-30 disabled:hover:text-[#737171] transition-colors"
            title="Add task"
            aria-label="Add task"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        
        {/* Full Modal Open Toggle */}
        <button
          type="button"
          onClick={onOpenFullModal}
          className="p-2 bg-[#1D1D22] border border-[#2A2D33] text-[#737171] hover:text-[#FDFDFD] hover:border-white/[0.1] rounded-lg transition-all duration-150 outline-none shrink-0"
          title="Open advanced task form"
          aria-label="Open advanced task form"
        >
          <CalendarDays className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
