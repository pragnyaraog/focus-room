"use client";

import React from 'react';

export default function AnalyticsTab() {
  const weeklyHours = [12, 18, 14, 22]; // Last 4 weeks
  const maxHours = Math.max(...weeklyHours);

  const subjects = [
    { name: 'Physics', percent: 45, color: 'bg-[#6366F1]' },
    { name: 'Mathematics', percent: 35, color: 'bg-[#D9A441]' },
    { name: 'Chemistry', percent: 20, color: 'bg-[#22C55E]' }
  ];

  return (
    <div className="space-y-10">
      {/* Weekly Sparkline */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Study Hours (Last 4 Weeks)</h3>
        <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22]">
          <div className="flex items-end gap-4 h-32">
            {weeklyHours.map((hours, i) => {
              const heightPercent = (hours / maxHours) * 100;
              return (
                <div key={i} className="flex-1 flex flex-col justify-end items-center gap-2 group">
                  <div className="w-full relative bg-[#0D0F12] rounded-t-sm max-w-[40px]">
                    <div 
                      className="w-full bg-[#B36357] rounded-t-sm transition-all duration-500" 
                      style={{ height: `${heightPercent}%` }} 
                    />
                    {/* Tooltip on hover */}
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-[#2A2D33] text-[#FDFDFD] text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                      {hours} hrs
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-[#737171]">Week {i + 1}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Subject Breakdown */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Subject Breakdown</h3>
        <div className="space-y-4 p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22]">
          {subjects.map(subject => (
            <div key={subject.name} className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#FDFDFD]">{subject.name}</span>
                <span className="text-[#9E9B9A]">{subject.percent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#0D0F12] overflow-hidden">
                <div 
                  className={`h-full rounded-full ${subject.color}`} 
                  style={{ width: `${subject.percent}%` }} 
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Strongest / Weakest Topics */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171]">Strongest Topics</h3>
            <div className="p-4 rounded-xl border border-[#22C55E]/20 bg-[#22C55E]/5 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#FDFDFD]">Linear Algebra</span>
                <span className="text-[#22C55E] font-bold">92%</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#FDFDFD]">Kinematics</span>
                <span className="text-[#22C55E] font-bold">88%</span>
              </div>
            </div>
          </div>
          
          <div className="space-y-4">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171]">Needs Review</h3>
            <div className="p-4 rounded-xl border border-[#C15B4E]/20 bg-[#C15B4E]/5 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#FDFDFD]">SN1 vs SN2</span>
                <span className="text-[#C15B4E] font-bold">61%</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#FDFDFD]">Integration</span>
                <span className="text-[#C15B4E] font-bold">65%</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
