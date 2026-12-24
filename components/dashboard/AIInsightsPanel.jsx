import React from "react";
import {
  Sparkles,
  Target,
  AlertTriangle,
  Users,
  CalendarClock,
  Lightbulb,
  ArrowUpRight,
} from "lucide-react";
import { aiCoach } from "./data/dashboard-data";

const TAG_STYLES = {
  Focus: "text-accent border-accent/30 bg-accent/10",
  Revision: "text-warning border-warning/30 bg-warning/10",
  Match: "text-success border-success/30 bg-success/10",
};

function Section({ icon: Icon, title, children }) {
  return (
    <div className="pt-4 border-t border-line first:pt-0 first:border-0">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-3.5 h-3.5 text-accent" strokeWidth={2} />
        <h4 className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
          {title}
        </h4>
      </div>
      {children}
    </div>
  );
}

export default function AIInsightsPanel() {
  return (
    <div className="surface-card border-l-2 border-l-accent p-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" strokeWidth={2} />
          <h3 className="font-heading text-[15px] font-semibold text-ink">
            AI Coach
          </h3>
        </div>
        <span className="text-[9px] font-mono uppercase tracking-wider text-accent border border-accent/30 bg-accent/10 px-1.5 py-0.5 rounded">
          Grounded
        </span>
      </div>

      {/* Today's goal */}
      <div className="mt-4 p-3 rounded-lg bg-canvas border border-line">
        <p className="text-[10px] font-mono uppercase tracking-wider text-ink-dim mb-1">
          Today's Goal
        </p>
        <p className="text-[13px] text-ink-secondary leading-relaxed">
          {aiCoach.todaysGoal}
        </p>
      </div>

      {/* Suggestions */}
      <Section icon={Lightbulb} title="Suggestions">
        <div className="space-y-3">
          {aiCoach.suggestions.map((s) => (
            <div key={s.id} className="space-y-1.5">
              <p className="text-[13px] text-ink-secondary leading-relaxed">{s.text}</p>
              <span
                className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                  TAG_STYLES[s.tag] || TAG_STYLES.Focus
                }`}
              >
                {s.tag}
              </span>
            </div>
          ))}
        </div>
      </Section>

      {/* Weak subjects */}
      {aiCoach.weakSubjects.length > 0 && <Section icon={AlertTriangle} title="Weak Subjects">
        <div className="space-y-2.5">
          {aiCoach.weakSubjects.map((w) => (
            <div key={w.id}>
              <div className="flex justify-between text-[11px] font-mono text-ink-muted mb-1">
                <span>{w.name}</span>
                <span className="text-error">{w.score}</span>
              </div>
              <div className="h-1 w-full rounded-full bg-canvas overflow-hidden">
                <div className="h-full rounded-full bg-error/70" style={{ width: `${w.score}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Section>}

      {/* Recommended rooms */}
      <Section icon={Users} title="Recommended Rooms">
        <div className="space-y-2">
          {aiCoach.recommendedRooms.map((r) => (
            <a
              key={r.id}
              href="/study-rooms"
              className="group flex items-center justify-between p-2.5 rounded-lg hover:bg-white/[0.03] transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[13px] text-ink truncate">{r.name}</p>
                <p className="text-[10px] font-mono text-ink-dim">{r.members} members</p>
              </div>
              <span className="flex items-center gap-1 text-[11px] font-mono text-accent">
                {r.alignment}%
                <ArrowUpRight className="w-3 h-3" />
              </span>
            </a>
          ))}
        </div>
      </Section>

      {/* Upcoming revision */}
      <Section icon={CalendarClock} title="Upcoming Revision">
        <div className="space-y-2">
          {aiCoach.upcomingRevision.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between p-2.5 rounded-lg bg-canvas border border-line"
            >
              <p className="text-[13px] text-ink truncate">{u.topic}</p>
              <span
                className={`shrink-0 ml-2 px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                  u.priority === "high"
                    ? "text-error border-error/30 bg-error/10"
                    : "text-warning border-warning/30 bg-warning/10"
                }`}
              >
                {u.due}
              </span>
            </div>
          ))}
        </div>
      </Section>

      {/* Tips */}
      <Section icon={Target} title="Personalized Tips">
        <ul className="space-y-2">
          {aiCoach.tips.map((tip, i) => (
            <li key={i} className="flex gap-2 text-[12px] text-ink-muted leading-relaxed">
              <span className="text-accent font-mono mt-0.5">→</span>
              {tip}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
