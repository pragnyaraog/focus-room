import React from "react";
import {
  DoorOpen,
  CheckCircle2,
  FileUp,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { activityTimeline } from "./data/dashboard-data";

const TYPE_MAP = {
  room: { icon: DoorOpen, color: "text-accent", ring: "border-accent/40 bg-accent/10" },
  session: { icon: CheckCircle2, color: "text-success", ring: "border-success/40 bg-success/10" },
  notes: { icon: FileUp, color: "text-ink-muted", ring: "border-line bg-surface" },
  ai: { icon: Sparkles, color: "text-accent", ring: "border-accent/40 bg-accent/10" },
  match: { icon: UserPlus, color: "text-success", ring: "border-success/40 bg-success/10" },
};

export default function ActivityTimeline() {
  return (
    <div className="surface-card p-5">
      <h3 className="font-heading text-[15px] font-semibold text-ink mb-5">
        Recent Activity
      </h3>

      <ol className="relative">
        {/* vertical line */}
        <span className="absolute left-[15px] top-2 bottom-2 w-px bg-line" aria-hidden />

        {activityTimeline.map((item) => {
          const { icon: Icon, color, ring } = TYPE_MAP[item.type] || TYPE_MAP.notes;
          return (
            <li key={item.id} className="relative flex gap-4 pb-5 last:pb-0">
              <span
                className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full border ${ring} ${color} shrink-0`}
              >
                <Icon className="w-4 h-4" strokeWidth={2} />
              </span>

              <div className="pt-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[13px] font-medium text-ink">{item.title}</p>
                  <span className="text-[10px] font-mono text-ink-dim shrink-0">
                    {item.time}
                  </span>
                </div>
                <p className="text-[12px] text-ink-muted truncate">{item.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
