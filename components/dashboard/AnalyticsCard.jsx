import React from "react";
import {
  Clock,
  Flame,
  Target,
  Focus,
  CheckCircle2,
  Timer,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

const ICONS = { Clock, Flame, Target, Focus, CheckCircle2, Timer };

export default function AnalyticsCard({ label, value, unit, delta, trend, icon }) {
  const Icon = ICONS[icon] || Clock;
  const isUp = trend === "up";

  return (
    <div className="surface-card p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center justify-center w-9 h-9 rounded-lg border border-line bg-surface text-accent">
          <Icon className="w-4 h-4" strokeWidth={2} />
        </span>
        <span
          className={`flex items-center gap-0.5 text-[11px] font-mono font-medium ${
            isUp ? "text-success" : "text-error"
          }`}
        >
          {isUp ? (
            <TrendingUp className="w-3 h-3" />
          ) : (
            <TrendingDown className="w-3 h-3" />
          )}
          {delta}
        </span>
      </div>

      <div>
        <div className="flex items-baseline gap-1">
          <span className="font-heading text-2xl font-bold text-ink tracking-tight">
            {value}
          </span>
          {unit && <span className="text-[12px] font-mono text-ink-dim">{unit}</span>}
        </div>
        <p className="mt-0.5 text-[12px] text-ink-muted">{label}</p>
      </div>
    </div>
  );
}
