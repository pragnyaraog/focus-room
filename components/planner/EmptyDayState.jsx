"use client";

import React from 'react';
import { Calendar } from 'lucide-react';

export default function EmptyDayState() {
  return (
    <div className="flex flex-col items-center justify-center py-4 px-2 text-center">
      <Calendar className="w-5 h-5 text-[#737171] mb-1.5" />
      <p className="text-[10px] font-semibold text-[#FDFDFD]">No events scheduled</p>
      <p className="text-[9px] text-[#737171]">Click the add icon or "+ New Event" to schedule.</p>
    </div>
  );
}
