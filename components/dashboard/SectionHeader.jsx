import React from "react";
import { ChevronRight } from "lucide-react";

export default function SectionHeader({ title, subtitle, action, icon: Icon }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4">
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon && (
          <span className="flex items-center justify-center w-7 h-7 rounded-lg border border-line bg-surface text-accent">
            <Icon className="w-3.5 h-3.5" strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-ink-dim font-mono mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {action && (
        <a
          href={action.href}
          className="group flex items-center gap-1 text-[12px] font-medium text-ink-muted hover:text-accent transition-colors duration-150 shrink-0"
        >
          {action.label}
          <ChevronRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </a>
      )}
    </div>
  );
}
