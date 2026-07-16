import React from "react";
import { ArrowRight, Signal } from "lucide-react";

const DIFFICULTY = {
  Easy: "text-success border-success/30 bg-success/10",
  Medium: "text-warning border-warning/30 bg-warning/10",
  Hard: "text-error border-error/30 bg-error/10",
};

export default function StudyCard({
  name,
  progress,
  lastStudied,
  estimatedCompletion,
  difficulty,
}) {
  return (
    <div className="surface-card group flex flex-col p-5 w-[230px] shrink-0 snap-start">
      <div className="flex items-start justify-between gap-2 mb-4">
        <h3 className="font-heading text-[14px] font-semibold text-ink group-hover:text-white transition-colors leading-snug">
          {name}
        </h3>
        <span
          className={`shrink-0 px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase ${
            DIFFICULTY[difficulty] || DIFFICULTY.Medium
          }`}
        >
          {difficulty}
        </span>
      </div>

      <div className="mt-auto space-y-3">
        <div>
          <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted mb-1.5">
            <span>PROGRESS</span>
            <span className="text-accent">{progress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-canvas overflow-hidden">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-ink-dim font-mono">
          <span>{lastStudied}</span>
          <span className="text-ink-muted">~{estimatedCompletion}</span>
        </div>

        <button className="w-full flex items-center justify-center gap-1.5 h-9 rounded-lg border border-line text-[12px] font-medium text-ink-secondary hover:text-ink hover:border-line-hover hover:bg-white/[0.03] transition-colors duration-150">
          Continue
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
