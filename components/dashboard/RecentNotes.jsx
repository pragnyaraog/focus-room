import React from "react";
import { FileText, FileType2, StickyNote, Clock3 } from "lucide-react";
import SectionHeader from "./SectionHeader";
import { recentNotes } from "./data/dashboard-data";

const TYPE_ICON = {
  PDF: FileType2,
  Doc: FileText,
  Note: StickyNote,
};

export default function RecentNotes() {
  return (
    <section>
      <SectionHeader
        title="Recent Notes"
        subtitle={`${recentNotes.length} documents`}
        icon={FileText}
        action={{ label: "All notes", href: "/notes" }}
      />
      <div className="surface-card divide-y divide-line p-1.5">
        {recentNotes.map((note) => {
          const Icon = TYPE_ICON[note.type] || FileText;
          return (
            <a
              key={note.id}
              href="/notes"
              className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/[0.03] transition-colors"
            >
              <span className="flex items-center justify-center w-9 h-9 rounded-lg border border-line bg-surface text-accent shrink-0">
                <Icon className="w-4 h-4" strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-ink truncate group-hover:text-white transition-colors">
                  {note.title}
                </p>
                <p className="text-[11px] font-mono text-ink-dim">
                  {note.subject} · {note.edited}
                </p>
              </div>
              <span className="text-[10px] font-mono uppercase text-ink-muted border border-line rounded px-1.5 py-0.5 shrink-0">
                {note.type}
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
