import React from "react";
import {
  Video,
  Plus,
  Users,
  Sparkles,
  Upload,
  BarChart3,
  ChevronRight,
} from "lucide-react";

const ICONS = { Video, Plus, Users, Sparkles, Upload, BarChart3 };

export default function QuickActionCard({ title, description, icon, href }) {
  const Icon = ICONS[icon] || Sparkles;

  return (
    <a
      href={href}
      className="surface-card group relative flex flex-col justify-between p-5 h-36 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
    >
      <div className="flex items-start justify-between">
        <span className="flex items-center justify-center w-11 h-11 rounded-xl border border-line bg-surface text-accent">
          <Icon className="w-5 h-5" strokeWidth={2} />
        </span>
        <ChevronRight className="w-4 h-4 text-ink-dim transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink-muted" />
      </div>

      <div>
        <h3 className="font-heading text-[15px] font-semibold text-ink group-hover:text-white transition-colors">
          {title}
        </h3>
        <p className="mt-1 text-[12px] text-ink-muted leading-relaxed line-clamp-2">
          {description}
        </p>
      </div>
    </a>
  );
}
