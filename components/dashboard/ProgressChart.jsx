import React from "react";
import { weeklyProgress } from "./data/dashboard-data";

export default function ProgressChart() {
  const max = Math.max(...weeklyProgress.hours, weeklyProgress.goal);
  const total = weeklyProgress.hours.reduce((a, b) => a + b, 0);

  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="font-heading text-[15px] font-semibold text-ink">
            Weekly Progress
          </h3>
          <p className="text-[11px] text-ink-dim font-mono mt-0.5">
            {total.toFixed(1)}h logged · goal {weeklyProgress.goal}h/day
          </p>
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 h-40">
        {weeklyProgress.hours.map((h, i) => {
          const heightPct = (h / max) * 100;
          const reached = h >= weeklyProgress.goal;
          return (
            <div key={weeklyProgress.labels[i]} className="flex-1 flex flex-col items-center gap-2 group">
              <div className="relative w-full flex items-end justify-center h-32">
                <div
                  className={`w-full max-w-[28px] rounded-t-md transition-colors duration-150 ${
                    reached ? "bg-accent" : "bg-accent/30 group-hover:bg-accent/50"
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-ink-muted group-hover:text-ink transition-colors">
                {weeklyProgress.labels[i]}
              </span>
            </div>
          );
        })}
      </div>

      {/* Goal line legend */}
      <div className="mt-4 flex items-center gap-4 text-[11px] font-mono text-ink-muted">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-accent" /> Met goal
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-accent/30" /> Below goal
        </span>
      </div>
    </div>
  );
}
