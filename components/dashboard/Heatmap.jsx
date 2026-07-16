import React from "react";
import { heatmapData } from "./data/dashboard-data";

const LEVELS = [
  "bg-canvas",
  "bg-accent/20",
  "bg-accent/40",
  "bg-accent/65",
  "bg-accent",
];

export default function Heatmap() {
  const cells = heatmapData[0];

  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-heading text-[15px] font-semibold text-ink">
            Study Heatmap
          </h3>
          <p className="text-[11px] text-ink-dim font-mono mt-0.5">
            Last {cells.length} days
          </p>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(12,minmax(0,1fr))] gap-1.5">
        {cells.map((level, i) => (
          <div
            key={i}
            className={`aspect-square rounded-[3px] ${LEVELS[level]} border border-white/[0.03]`}
            title={`Day ${i + 1}: ${level} sessions`}
          />
        ))}
      </div>

      <div className="mt-4 flex items-center justify-end gap-1.5 text-[10px] font-mono text-ink-dim">
        <span>Less</span>
        {LEVELS.map((c, i) => (
          <span key={i} className={`w-3 h-3 rounded-[2px] ${c} border border-white/[0.03]`} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
