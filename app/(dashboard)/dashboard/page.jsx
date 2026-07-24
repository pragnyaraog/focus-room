"use client";

import React, { useState, useEffect } from "react";
import {
  ArrowRight, Clock, Flame, Sparkles, Video,
  FileText, BookOpen, Users, Play, Plus,
  Target, CheckCircle2, Circle, Dot
} from "lucide-react";
import { studySubjects, upcomingSessions, recentNotes } from "../../../components/dashboard/data/dashboard-data";
import { useAuth } from "@/context/AuthContext";
import { getDashboardStats } from "@/app/actions/analytics";

// ─── Mock live data ────────────────────────────────────────────────────────────
const liveRooms = [
  {
    id: 1, name: "Advanced Mechanics Grind",
    subject: "Physics", count: 6,
    tags: ["Problem Set", "JEE"],
    avatars: [
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=40&q=80",
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=40&q=80",
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=40&q=80",
    ]
  },
  {
    id: 2, name: "Organic Chem Problem Set",
    subject: "Chemistry", count: 4,
    tags: ["Reaction Mechanisms"],
    avatars: [
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=40&q=80",
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=40&q=80",
    ]
  },
  {
    id: 3, name: "Late Night Calculus",
    subject: "Mathematics", count: 9,
    tags: ["Integration", "Series"],
    avatars: [
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=40&q=80",
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=40&q=80",
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=40&q=80",
    ]
  },
];

const friendsOnline = [
  { name: "Priya S.",   initials: "PS", subject: "Linear Algebra",    online: true,  src: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=40&q=80" },
  { name: "Rohan D.",   initials: "RD", subject: "Thermodynamics",    online: true,  src: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=40&q=80" },
  { name: "Ananya I.",  initials: "AI", subject: "Organic Chemistry", online: true,  src: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=40&q=80" },
  { name: "Vikram N.",  initials: "VN", subject: "Data Structures",   online: false, src: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=40&q=80" },
];

const todayGoalItems = [
  { text: "Complete Thermodynamics Ch.4",  done: true },
  { text: "Attend Mechanics group session", done: false },
  { text: "Review 3 Organic Chem doubts",  done: false },
];

const subjectColorMap = {
  Physics:     "bg-[#B36357]/10 text-[#B36357]",
  Chemistry:   "bg-[#22C55E]/10 text-[#22C55E]",
  Mathematics: "bg-[#FBBF24]/10 text-[#FBBF24]",
  "Computer Science": "bg-[#9E9B9A]/10 text-[#9E9B9A]",
  Biology:     "bg-[#22C55E]/10 text-[#22C55E]",
  Humanities:  "bg-[#9E9B9A]/10 text-[#9E9B9A]",
  default:     "bg-[#9E9B9A]/10 text-[#9E9B9A]",
};
function subjectColor(s) { return subjectColorMap[s] || subjectColorMap.default; }

// ─── Shared: Section header ────────────────────────────────────────────────────
function SectionHeader({ title, href, hrefLabel, children }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2.5">
        {children}
        <h2 className="text-sm font-semibold text-[#FDFDFD]">{title}</h2>
      </div>
      {href && (
        <a href={href} onClick={e => e.preventDefault()}
          className="text-[11px] text-[#9E9B9A] hover:text-[#B36357] flex items-center gap-1 transition-colors duration-150">
          {hrefLabel || "See all"} <ArrowRight className="w-3 h-3" />
        </a>
      )}
    </div>
  );
}

// ─── Live dot ─────────────────────────────────────────────────────────────────
function LiveDot({ className = "" }) {
  return (
    <span className={`relative flex h-2 w-2 ${className}`}>
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-60" />
      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22C55E]" />
    </span>
  );
}

// ─── Resume Last Session ───────────────────────────────────────────────────────
function ResumeLastSession() {
  const last = studySubjects[0];
  return (
    <div className="flex items-center justify-between px-5 py-4 bg-[#1D1D22] border border-[#2A2D33] rounded-xl group hover:border-[#2A2D33] transition-colors duration-150">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-[#B36357]/10 flex items-center justify-center shrink-0">
          <BookOpen className="w-4 h-4 text-[#B36357]" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-[#9E9B9A] uppercase tracking-wider mb-0.5">Last session · {last.lastStudied}</p>
          <p className="text-sm font-semibold text-[#FDFDFD] truncate">{last.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-4 shrink-0">
        <div className="hidden sm:flex flex-col items-end">
          <span className="text-xs font-bold text-[#B36357]">{last.progress}%</span>
          <div className="w-20 h-1 bg-[#0D0F12] rounded-full mt-1 overflow-hidden">
            <div className="h-full bg-[#B36357] rounded-full" style={{ width: `${last.progress}%` }} />
          </div>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-[#B36357] hover:bg-[#C96C5E] text-white text-xs font-semibold rounded-lg transition-colors duration-150">
          <Play className="w-3.5 h-3.5" /> Resume
        </button>
      </div>
    </div>
  );
}

// ─── Live Study Rooms ──────────────────────────────────────────────────────────
function LiveStudyRooms() {
  const totalStudying = liveRooms.reduce((a, r) => a + r.count, 0);
  return (
    <section>
      <SectionHeader title="Live Rooms" href="/study-rooms" hrefLabel="Browse all">
        <LiveDot />
        <span className="text-[10px] font-medium text-[#22C55E]">{totalStudying} studying now</span>
      </SectionHeader>

      <div className="space-y-2">
        {liveRooms.map(room => (
          <div
            key={room.id}
            className="flex items-center justify-between px-4 py-3.5 bg-[#1D1D22] border border-[#2A2D33] rounded-xl hover:border-[#2A2D33] hover:bg-[#2A2D33]/30 transition-all duration-150 group cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <LiveDot />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[#FDFDFD] truncate">{room.name}</span>
                  <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${subjectColor(room.subject)}`}>
                    {room.subject}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  {room.tags.map(t => (
                    <span key={t} className="text-[9px] text-[#9E9B9A] border border-[#2A2D33] px-1.5 py-0.5 rounded">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:flex -space-x-2">
                {room.avatars.slice(0, 3).map((src, i) => (
                  <img key={i} src={src} alt="" className="w-6 h-6 rounded-full border-2 border-[#1D1D22] object-cover" />
                ))}
                {room.count > 3 && (
                  <div className="w-6 h-6 rounded-full border-2 border-[#1D1D22] bg-[#2A2D33]/30 flex items-center justify-center text-[8px] font-bold text-[#9E9B9A]">
                    +{room.count - 3}
                  </div>
                )}
              </div>
              <button
                onClick={e => e.stopPropagation()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#22C55E]/10 hover:bg-[#22C55E]/20 border border-[#22C55E]/20 text-[#22C55E] text-[11px] font-semibold rounded-lg transition-all duration-150"
              >
                <Play className="w-3 h-3" /> Join
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── Continue Studying ─────────────────────────────────────────────────────────
function ContinueStudying() {
  const subjects = studySubjects.slice(0, 3);
  const diffStyle = {
    Hard:   "bg-[#EF4444]/10 text-[#EF4444]",
    Medium: "bg-[#FBBF24]/10 text-[#FBBF24]",
    Easy:   "bg-[#22C55E]/10 text-[#22C55E]",
  };
  return (
    <section>
      <SectionHeader title="Continue Studying" href="/notes" hrefLabel="All subjects">
        <BookOpen className="w-3.5 h-3.5 text-[#9E9B9A]" />
      </SectionHeader>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {subjects.map(s => (
          <div
            key={s.id}
            className="flex flex-col gap-3 p-4 bg-[#1D1D22] border border-[#2A2D33] rounded-xl hover:border-[#2A2D33] hover:bg-[#2A2D33]/30 transition-all duration-150 cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[#FDFDFD] leading-snug flex-1">{s.name}</span>
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${diffStyle[s.difficulty]}`}>
                {s.difficulty}
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#9E9B9A]">{s.progress}% complete</span>
                <span className="text-[#9E9B9A] flex items-center gap-1"><Clock className="w-2.5 h-2.5" /> {s.lastStudied}</span>
              </div>
              <div className="h-1 bg-[#0D0F12] rounded-full overflow-hidden">
                <div className="h-full bg-[#B36357] rounded-full transition-all duration-700" style={{ width: `${s.progress}%` }} />
              </div>
            </div>
            <button className="text-[10px] font-semibold text-[#B36357] group-hover:text-[#FDFDFD] text-left flex items-center gap-1 transition-colors duration-150">
              Continue <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── Upcoming Session ──────────────────────────────────────────────────────────
function UpcomingSession() {
  const next = upcomingSessions.find(s => !s.live) || upcomingSessions[1];
  const avatarSrcs = [
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=40&q=80",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=40&q=80",
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=40&q=80",
  ];
  return (
    <section>
      <SectionHeader title="Upcoming Session" href="/study-rooms" hrefLabel="All sessions">
        <Calendar className="w-3.5 h-3.5 text-[#9E9B9A]" />
      </SectionHeader>

      <div className="flex items-center justify-between px-5 py-4 bg-[#1D1D22] border border-[#2A2D33] rounded-xl hover:border-[#2A2D33] transition-colors duration-150">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <div className="text-center shrink-0">
            <p className="text-xl font-bold text-[#FDFDFD] font-mono">{next.time}</p>
            <p className="text-[9px] text-[#9E9B9A]">today</p>
          </div>
          <div className="w-px h-10 bg-white/[0.06] shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#FDFDFD] truncate">{next.roomName}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded ${subjectColor(next.subject)}`}>
                {next.subject}
              </span>
              <span className="text-[10px] text-[#9E9B9A]">{next.participants} participants</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex -space-x-2">
            {avatarSrcs.slice(0, 3).map((src, i) => (
              <img key={i} src={src} alt="" className="w-6 h-6 rounded-full border-2 border-[#1D1D22] object-cover" />
            ))}
          </div>
          <button className="px-4 py-2 border border-[#2A2D33] hover:border-[#2A2D33] text-[#9E9B9A] hover:text-[#FDFDFD] text-[11px] font-semibold rounded-lg transition-all duration-150">
            Remind me
          </button>
        </div>
      </div>
    </section>
  );
}

// Calendar icon for UpcomingSession section header
function Calendar(props) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

// ─── Recent Notes ──────────────────────────────────────────────────────────────
function RecentNotes() {
  const noteTypeStyle = {
    PDF:  "bg-[#EF4444]/10 text-[#EF4444]",
    Doc:  "bg-[#9E9B9A]/10 text-[#9E9B9A]",
    Note: "bg-[#FBBF24]/10 text-[#FBBF24]",
  };
  return (
    <section>
      <SectionHeader title="Recent Notes" href="/notes" hrefLabel="All notes">
        <FileText className="w-3.5 h-3.5 text-[#9E9B9A]" />
      </SectionHeader>

      <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl divide-y divide-white/[0.04] overflow-hidden">
        {recentNotes.slice(0, 3).map(note => (
          <div
            key={note.id}
            className="flex items-center justify-between px-4 py-3 hover:bg-white/[0.02] transition-colors duration-150 cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${noteTypeStyle[note.type] || noteTypeStyle.Note}`}>
                {note.type}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#FDFDFD] truncate group-hover:text-[#B36357] transition-colors">{note.title}</p>
                <p className="text-[10px] text-[#9E9B9A] mt-0.5">{note.subject} · {note.edited}</p>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-[#9E9B9A] opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ml-2" />
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── RIGHT RAIL ───────────────────────────────────────────────────────────────

// Today's Goal
function TodaysGoal() {
  const [items, setItems] = useState(todayGoalItems);
  const doneCount = items.filter(i => i.done).length;
  const pct = Math.round((doneCount / items.length) * 100);

  const toggle = (idx) => {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, done: !item.done } : item));
  };

  return (
    <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-3.5 h-3.5 text-[#B36357]" />
          <span className="text-xs font-semibold text-[#FDFDFD]">Today's Goal</span>
        </div>
        <span className="text-[10px] font-semibold text-[#B36357]">{doneCount}/{items.length}</span>
      </div>
      <div className="h-1 bg-[#0D0F12] rounded-full overflow-hidden">
        <div className="h-full bg-[#B36357] rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="space-y-2 pt-0.5">
        {items.map((item, i) => (
          <button
            key={i}
            onClick={() => toggle(i)}
            className="w-full flex items-start gap-2.5 text-left group"
          >
            {item.done
              ? <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
              : <Circle className="w-4 h-4 text-[#9E9B9A]/40 group-hover:text-[#9E9B9A] shrink-0 mt-0.5 transition-colors" />
            }
            <span className={`text-xs leading-snug transition-colors ${item.done ? 'text-[#9E9B9A] line-through' : 'text-[#FDFDFD]'}`}>
              {item.text}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// AI Coach (unified single card)
function AiCoach() {
  return (
    <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#B36357]" />
          <span className="text-xs font-semibold text-[#FDFDFD]">AI Coach</span>
        </div>
        <a href="/ai-coach" onClick={e => e.preventDefault()}
          className="text-[10px] text-[#9E9B9A] hover:text-[#B36357] transition-colors">
          Full report →
        </a>
      </div>

      {/* Primary recommendation */}
      <div className="p-3 bg-[#0D0F12] border border-[#2A2D33] rounded-lg space-y-1.5">
        <p className="text-[9px] font-semibold text-[#9E9B9A] uppercase tracking-wider">Study now</p>
        <p className="text-xs text-[#FDFDFD] leading-relaxed">
          Start <span className="text-[#B36357] font-semibold">Thermodynamics Ch.4</span> — your 58% quiz score drops further without review before Friday.
        </p>
      </div>

      {/* Two signals */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 bg-[#0D0F12] rounded-lg border border-[#2A2D33]">
          <p className="text-[9px] text-[#9E9B9A] mb-1 font-medium">Weak topic</p>
          <p className="text-[11px] font-semibold text-[#FBBF24]">SN1 vs SN2</p>
          <p className="text-[9px] text-[#9E9B9A] mt-0.5">3 open doubts</p>
        </div>
        <div className="p-2.5 bg-[#0D0F12] rounded-lg border border-[#2A2D33]">
          <p className="text-[9px] text-[#9E9B9A] mb-1 font-medium">Peak window</p>
          <p className="text-[11px] font-semibold text-[#FDFDFD]">9 – 11 AM</p>
          <p className="text-[9px] text-[#9E9B9A] mt-0.5">22% better focus</p>
        </div>
      </div>

      <button className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-[#B36357] hover:bg-[#C96C5E] text-white text-[11px] font-semibold rounded-lg transition-colors duration-150">
        Start session <ArrowRight className="w-3 h-3" />
      </button>
    </div>
  );
}

// Friends Online
function FriendsOnline() {
  const onlineCount = friendsOnline.filter(f => f.online).length;
  return (
    <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-[#9E9B9A]" />
          <span className="text-xs font-semibold text-[#FDFDFD]">Friends Online</span>
        </div>
        <span className="text-[10px] font-medium text-[#22C55E]">{onlineCount} active</span>
      </div>

      <div className="space-y-2.5">
        {friendsOnline.map((f, i) => (
          <div key={i} className="flex items-center justify-between group">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <img src={f.src} alt={f.name} className="w-7 h-7 rounded-full object-cover border border-[#2A2D33]" />
                <span className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#1D1D22] ${f.online ? 'bg-[#22C55E]' : 'bg-[#9E9B9A]/40'}`} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#FDFDFD] truncate">{f.name}</p>
                <p className="text-[9px] text-[#9E9B9A] truncate">{f.online ? `Studying ${f.subject}` : 'Offline'}</p>
              </div>
            </div>
            {f.online && (
              <button className="text-[10px] font-medium text-[#9E9B9A] hover:text-[#B36357] border border-[#2A2D33] hover:border-[#B36357]/30 px-2 py-1 rounded-md transition-all duration-150 shrink-0 opacity-0 group-hover:opacity-100">
                Study
              </button>
            )}
          </div>
        ))}
      </div>

      <button className="w-full text-[10px] font-medium text-[#9E9B9A] hover:text-[#FDFDFD] py-1.5 border border-[#2A2D33] hover:border-[#2A2D33] rounded-lg transition-all duration-150 flex items-center justify-center gap-1.5">
        <Plus className="w-3 h-3" /> Invite friends
      </button>
    </div>
  );
}

// Study Progress (compact 2 KPIs)
function StudyProgress() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    weeklyStudyHours: "0.0",
    streak: 0,
    longestStreak: 0
  });

  useEffect(() => {
    async function loadStats() {
      if (user) {
        const { data } = await getDashboardStats();
        if (data) {
          setStats(data);
        }
      }
    }
    loadStats();
  }, [user]);

  return (
    <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#FDFDFD]">This Week</span>
        <a href="/analytics" onClick={e => e.preventDefault()}
          className="text-[10px] text-[#9E9B9A] hover:text-[#B36357] transition-colors">
          Analytics →
        </a>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 bg-[#0D0F12] rounded-lg">
          <p className="text-[9px] text-[#9E9B9A] mb-1">Study hours</p>
          <p className="text-lg font-bold text-[#FDFDFD]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{stats.weeklyStudyHours}<span className="text-xs font-normal text-[#9E9B9A] ml-0.5">h</span></p>
          <p className="text-[9px] text-[#22C55E] mt-0.5">Active</p>
        </div>
        <div className="p-2.5 bg-[#0D0F12] rounded-lg">
          <p className="text-[9px] text-[#9E9B9A] mb-1">Streak</p>
          <p className="text-lg font-bold text-[#FDFDFD]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{stats.streak}<span className="text-xs font-normal text-[#9E9B9A] ml-0.5">d</span></p>
          <p className="text-[9px] text-[#22C55E] mt-0.5">Best: {stats.longestStreak}d</p>
        </div>
      </div>
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="flex items-center gap-1.5 text-[#9E9B9A]"><Flame className="w-3 h-3 text-[#22C55E]" /> Focus score</span>
          <span className="font-semibold text-[#FDFDFD]">0/100</span>
        </div>
        <div className="h-1 bg-[#0D0F12] rounded-full overflow-hidden">
          <div className="h-full bg-[#B36357] rounded-full" style={{ width: `0%` }} />
        </div>
      </div>
    </div>
  );
}

// ─── Live global badge ─────────────────────────────────────────────────────────
function LiveBadge() {
  const [count, setCount] = useState(247);
  useEffect(() => {
    const id = setInterval(() => {
      setCount(c => c + Math.floor(Math.random() * 3) - 1);
    }, 4000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex items-center gap-2">
      <LiveDot />
      <span className="text-[11px] font-medium text-[#9E9B9A]">
        <span className="text-[#22C55E] font-semibold">{count}</span> students studying globally right now
      </span>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { profile } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = profile?.full_name ? profile.full_name.split(' ')[0] : 'User';

  return (
    <div className="text-[#FDFDFD] min-h-full">
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 py-8 space-y-8">

        {/* ── Page Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#FDFDFD]"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              {greeting}, {firstName}
            </h1>
            <div className="flex items-center gap-4 mt-2">
              <LiveBadge />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a href="/study-rooms/new" onClick={e => e.preventDefault()}
              className="flex items-center gap-2 px-4 py-2 bg-[#B36357] hover:bg-[#C96C5E] text-white text-xs font-semibold rounded-lg transition-colors duration-150">
              <Plus className="w-3.5 h-3.5" /> Create Room
            </a>
            <a href="/doubt-solver" onClick={e => e.preventDefault()}
              className="flex items-center gap-2 px-4 py-2 border border-[#2A2D33] hover:border-[#2A2D33] text-[#9E9B9A] hover:text-[#FDFDFD] text-xs font-semibold rounded-lg transition-all duration-150">
              <Sparkles className="w-3.5 h-3.5" /> Ask AI
            </a>
          </div>
        </div>

        {/* ── Resume last session banner ── */}
        <ResumeLastSession />

        {/* ── 70 / 30 workspace split ── */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-8 items-start">

          {/* ── LEFT — 70% ── */}
          <div className="space-y-10 min-w-0">
            <LiveStudyRooms />
            <ContinueStudying />
            <UpcomingSession />
            <RecentNotes />
          </div>

          {/* ── RIGHT RAIL — 30% ── */}
          <div className="space-y-4 xl:sticky xl:top-6">
            <TodaysGoal />
            <AiCoach />
            <FriendsOnline />
            <StudyProgress />
          </div>

        </div>
      </div>
    </div>
  );
}
