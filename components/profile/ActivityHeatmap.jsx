"use client";

import React, { useMemo } from 'react';
import HeatmapCell from './HeatmapCell';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const getMonthLabels = () => {
  const today = new Date();
  const labels = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    labels.push(MONTHS[d.getMonth()]);
  }
  return labels;
};

/**
 * Map a session count to a heat level 0-4
 */
function countToLevel(count) {
  if (count === 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

/**
 * Build a 53-week grid from a { dateKey: count } map.
 * dateKey format: 'YYYY-MM-DD'
 */
function buildGrid(dateMap) {
  const weeks = 53;
  const daysInWeek = 7;
  const grid = [];

  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const startDate = new Date(today.getFullYear(), today.getMonth() - 12, today.getDate());

  for (let w = 0; w < weeks; w++) {
    const week = [];
    for (let d = 0; d < daysInWeek; d++) {
      const cellDate = new Date(startDate);
      cellDate.setDate(startDate.getDate() + w * 7 + d);

      if (cellDate > today) {
        week.push(null);
        continue;
      }

      const key = cellDate.toISOString().slice(0, 10);
      const count = dateMap[key] || 0;
      const level = countToLevel(count);
      const dateStr = cellDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      week.push({ dateStr, level, count });
    }
    grid.push(week);
  }

  return grid;
}

export default function ActivityHeatmap({ dateMap = {}, totalSessions = 0 }) {
  const monthLabels = useMemo(() => getMonthLabels(), []);
  const grid = useMemo(() => buildGrid(dateMap), [dateMap]);

  return (
    <div className="flex flex-col gap-3 animate-in fade-in duration-500">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#FDFDFD]">
          {totalSessions} session{totalSessions !== 1 ? 's' : ''} in the last year
        </span>
        <div className="flex items-center gap-1.5 text-[#9E9B9A]">
          <span className="mr-1">Less</span>
          <div className="w-[11px] h-[11px] rounded-sm border bg-[#1D1D22] border-[#2A2D33]" />
          <div className="w-[11px] h-[11px] rounded-sm border bg-[#3D2B26] border-[#3D2B26]" />
          <div className="w-[11px] h-[11px] rounded-sm border bg-[#5C3B32] border-[#5C3B32]" />
          <div className="w-[11px] h-[11px] rounded-sm border bg-[#8B5040] border-[#8B5040]" />
          <div className="w-[11px] h-[11px] rounded-sm border bg-[#B36357] border-[#B36357]" />
          <span className="ml-1">More</span>
        </div>
      </div>

      <div className="p-5 rounded-xl border border-[#2A2D33] bg-[#0D0F12] overflow-x-auto scrollbar-none">
        <div className="min-w-max flex flex-col gap-1">
          {/* Month labels */}
          <div className="flex justify-between pl-8 text-[10px] font-semibold text-[#737171] mb-1">
            {monthLabels.map((m, i) => <span key={i}>{m}</span>)}
          </div>

          <div className="flex gap-2">
            {/* Day labels */}
            <div className="flex flex-col justify-between text-[9px] font-semibold text-[#737171] pt-2 pb-2 h-full">
              <span>Mon</span>
              <span>Wed</span>
              <span>Fri</span>
            </div>

            {/* Grid */}
            <div className="flex gap-[3px]" role="grid">
              {grid.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[3px]" role="row">
                  {week.map((cell, dIdx) => (
                    cell ? (
                      <HeatmapCell
                        key={`${wIdx}-${dIdx}`}
                        level={cell.level}
                        dateStr={cell.dateStr}
                        count={cell.count}
                      />
                    ) : (
                      <div key={`${wIdx}-${dIdx}`} className="w-[11px] h-[11px]" />
                    )
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="text-[10px] text-[#737171]">
        <button type="button" className="hover:text-[#9E9B9A] transition-colors outline-none focus-visible:underline">
          Learn how activity is tracked
        </button>
      </div>
    </div>
  );
}
