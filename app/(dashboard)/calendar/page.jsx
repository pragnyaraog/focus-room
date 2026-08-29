"use client";

import React from 'react';
import PlannerShell from '@/components/planner/PlannerShell';

export default function CalendarPageRedirect() {
  return (
    <div className="bg-[#0D0F12] blueprint-grid min-h-full p-4 md:p-6 text-[#FDFDFD]">
      <div className="max-w-[1400px] mx-auto">
        <PlannerShell />
      </div>
    </div>
  );
}
