import React from "react";

export default function StatsCard({ label, value, unit, hint, children }) {
  return (
    <div className="surface-card p-5 flex flex-col">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[12px] font-mono uppercase tracking-wider text-ink-dim">
          {label}
        </p>
        {hint && <span className="text-[11px] text-ink-muted font-mono">{hint}</span>}
      </div>

      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-heading text-3xl font-bold text-ink tracking-tight">
          {value}
        </span>
        {unit && <span className="text-[13px] font-mono text-ink-dim">{unit}</span>}
      </div>

      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
