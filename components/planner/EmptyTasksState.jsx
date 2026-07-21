"use client";

import React from 'react';
import { ClipboardList } from 'lucide-react';

export default function EmptyTasksState({ filter = 'today' }) {
  const message = filter === 'today' 
    ? 'Nothing due today — nice work!' 
    : filter === 'upcoming'
      ? 'No upcoming tasks scheduled.'
      : 'Your checklist is empty.';

  return (
    <div className="flex flex-col items-center justify-center py-8 px-4 text-center border border-dashed border-[#2A2D33]/60 bg-[#1D1D22]/20 rounded-xl">
      <ClipboardList className="w-6 h-6 text-[#737171] mb-2" />
      <p className="text-xs font-semibold text-[#FDFDFD]">{message}</p>
      <p className="text-[10px] text-[#737171] mt-0.5">Use the quick add bar above to plan your day.</p>
    </div>
  );
}
