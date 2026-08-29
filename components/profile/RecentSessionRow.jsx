"use client";

import React from 'react';
import { Clock, BookOpen } from 'lucide-react';

export default function RecentSessionRow({ date, subject, duration, partners = [] }) {
  return (
    <div className="flex items-center justify-between p-4 rounded-xl bg-[#1D1D22] border border-[#2A2D33] hover:border-[#2A2D33]/80 transition-colors">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-[#0D0F12] flex flex-col items-center justify-center shrink-0 border border-[#2A2D33]/50">
          <span className="text-[10px] font-bold text-[#9E9B9A] uppercase tracking-wider">{date.month}</span>
          <span className="text-sm font-bold text-[#FDFDFD] leading-none">{date.day}</span>
        </div>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-[#FDFDFD] truncate">{subject}</h4>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-[#737171]">
              <Clock className="w-3 h-3" />
              <span>{duration}</span>
            </div>
            {partners.length > 0 && (
              <div className="flex items-center gap-1 text-[11px] font-semibold text-[#737171]">
                <span>with {partners.length} {partners.length === 1 ? 'partner' : 'partners'}</span>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {partners.length > 0 && (
        <div className="hidden sm:flex items-center -space-x-2 shrink-0">
          {partners.map((p, i) => (
            <div key={i} className="w-6 h-6 rounded-full bg-[#2A2D33] border-2 border-[#1D1D22] flex items-center justify-center text-[8px] font-bold text-[#FDFDFD]">
              {p.initials}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
