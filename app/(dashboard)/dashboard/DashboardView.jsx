"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, Clock, Flame, Sparkles, Video,
  FileText, BookOpen, Play, Plus, Users,
  Target, CheckCircle2, Circle, Dot
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { updateTask } from "@/app/actions/tasks";
import { updateEvent } from "@/app/actions/calendar";
import RevisionPlan from "@/components/dashboard/RevisionPlan";
import SessionSummaries from "@/components/study-rooms/collaboration/SessionSummaries";
import { joinRoom } from "@/app/actions/rooms";
import FriendsOnline from "@/components/dashboard/FriendsOnline";
import { toast } from "@/components/ui/toast";

const subjectPalette = [
  "bg-[#B36357]/10 text-[#B36357]",
  "bg-[#22C55E]/10 text-[#22C55E]",
  "bg-[#FBBF24]/10 text-[#FBBF24]",
  "bg-[#9E9B9A]/10 text-[#9E9B9A]",
];
function subjectColor(subject = "") {
  let hash = 0;
  for (const character of subject) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return subjectPalette[Math.abs(hash) % subjectPalette.length];
}

// ─── Shared: Section header ────────────────────────────────────────────────────
function SectionHeader({ title, href, hrefLabel, children }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2.5">
        {children}
        <h2 className="text-sm font-semibold text-[#FDFDFD]">{title}</h2>
      </div>
      {href ? (
        <Link
          href={href}
          className="text-[11px] text-[#9E9B9A] hover:text-[#B36357] flex items-center gap-1 transition-colors duration-150"
        >
          {hrefLabel || "See all"} <ArrowRight className="w-3 h-3" />
        </Link>
      ) : null}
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
function ResumeLastSession({ lastSession }) {
  const router = useRouter();

  // Progress % pending: no topic-completion tracking mechanism exists yet (future phase)
  if (!lastSession) {
    return (
      <div className="flex items-center justify-between px-5 py-4 bg-[#1D1D22] border border-[#2A2D33] rounded-xl">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#B36357]/10 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-[#B36357]" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-[#9E9B9A] uppercase tracking-wider mb-0.5">Last session</p>
            <p className="text-sm font-semibold text-[#FDFDFD] truncate">No recent study session</p>
          </div>
        </div>
        <button
          onClick={() => router.push("/study-rooms")}
          className="flex items-center gap-2 px-4 py-2 bg-[#B36357] hover:bg-[#C96C5E] text-white text-xs font-semibold rounded-lg transition-colors duration-150"
        >
          <Play className="w-3.5 h-3.5" /> Start Studying
        </button>
      </div>
    );
  }

  const handleResume = () => {
    if (lastSession.roomId) {
      router.push(`/study-rooms/${lastSession.roomId}`);
    } else {
      router.push("/study-rooms");
    }
  };

  return (
    <div className="flex items-center justify-between px-5 py-4 bg-[#1D1D22] border border-[#2A2D33] rounded-xl group hover:border-[#2A2D33] transition-colors duration-150">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-[#B36357]/10 flex items-center justify-center shrink-0">
          <BookOpen className="w-4 h-4 text-[#B36357]" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-[#9E9B9A] uppercase tracking-wider mb-0.5">Last session · {lastSession.lastStudied}</p>
          <p className="text-sm font-semibold text-[#FDFDFD] truncate">{lastSession.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-4 shrink-0">
        {/* Progress % omitted per Part B item 3 */}
        <button
          onClick={handleResume}
          className="flex items-center gap-2 px-4 py-2 bg-[#B36357] hover:bg-[#C96C5E] text-white text-xs font-semibold rounded-lg transition-colors duration-150"
        >
          <Play className="w-3.5 h-3.5" /> Resume
        </button>
      </div>
    </div>
  );
}

// ─── Live Study Rooms ──────────────────────────────────────────────────────────
function LiveStudyRooms({ rooms, totalStudying }) {
  const router = useRouter();

  const handleJoin = async (e, roomId) => {
    e.stopPropagation();
    const result = await joinRoom(roomId);
    if (result.error) {
      if (result.error.error === 'room_full') router.refresh();
      toast({ title: result.error.error === 'room_full' ? 'Room full' : 'Could not join room',
        description: result.error.message, variant: 'destructive' });
      return;
    }
    router.push(`/study-rooms/${roomId}`);
  };

  return (
    <section>
      <SectionHeader title="Live Rooms" href="/study-rooms" hrefLabel="Browse all">
        <LiveDot />
        <span className="text-[10px] font-medium text-[#22C55E]">{totalStudying} studying now</span>
      </SectionHeader>

      <div className="space-y-2">
        {rooms.length === 0 ? (
          <div className="px-4 py-6 bg-[#1D1D22] border border-[#2A2D33] rounded-xl text-center text-xs text-[#9E9B9A]">
            No live public study rooms active right now.
          </div>
        ) : (
          rooms.map((room) => (
            <div
              key={room.id}
              onClick={() => router.push(`/study-rooms/${room.id}`)}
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
                  {room.tags && room.tags.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-1">
                      {room.tags.map((t) => (
                        <span key={t} className="text-[9px] text-[#9E9B9A] border border-[#2A2D33] px-1.5 py-0.5 rounded">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden sm:flex -space-x-2">
                  {room.avatars.length === 0 && <span className="grid h-6 w-6 place-items-center rounded-full border-2 border-[#1D1D22] bg-[#B36357]/20 text-[9px] text-[#E19C90]" aria-hidden>{room.name.slice(0, 1).toUpperCase()}</span>}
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
                  onClick={(e) => handleJoin(e, room.id)}
                  disabled={!room.isMember && room.maxMembers != null && room.count >= room.maxMembers}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#22C55E]/10 hover:bg-[#22C55E]/20 border border-[#22C55E]/20 text-[#22C55E] text-[11px] font-semibold rounded-lg transition-all duration-150 disabled:cursor-not-allowed disabled:border-[#2A2D33] disabled:bg-[#2A2D33]/40 disabled:text-[#9E9B9A] disabled:shadow-none"
                >
                  <Play className="w-3 h-3" /> {!room.isMember && room.maxMembers != null && room.count >= room.maxMembers ? 'Room full' : room.isMember ? 'Rejoin' : 'Join'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

// ─── Continue Studying ─────────────────────────────────────────────────────────
function ContinueStudying({ subjects = [] }) {
  // Progress % pending: no topic-completion tracking mechanism exists yet (future phase)
  if (subjects.length === 0) return null;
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

      {subjects.length === 0 ? (
        <div className="px-4 py-6 bg-[#1D1D22] border border-[#2A2D33] rounded-xl text-center text-xs text-[#9E9B9A]">
          No active study-room subjects yet. Join or create a room to see its subject here.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {subjects.map((s) => (
            <Link
              href={`/study-rooms/${s.roomId}`}
              key={s.id}
              className="flex flex-col gap-3 rounded-xl border border-[#2A2D33] bg-[#1D1D22] p-4 transition-all duration-150 hover:bg-[#2A2D33]/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E19C90] group"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#FDFDFD] leading-snug flex-1">{s.name}</span>
                {s.difficulty && diffStyle[s.difficulty] ? (
                  <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${diffStyle[s.difficulty]}`}>
                    {s.difficulty}
                  </span>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[10px]">
                  {/* Progress % omitted per Part B item 3 */}
                  <span className="text-[#9E9B9A] flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" /> {s.lastStudied}
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-semibold text-[#B36357] group-hover:text-[#FDFDFD] text-left flex items-center gap-1 transition-colors duration-150">
                Continue <ArrowRight className="w-3 h-3" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Upcoming Session ──────────────────────────────────────────────────────────
function UpcomingSession({ next }) {
  const router = useRouter();

  if (!next) {
    return (
      <section>
        <SectionHeader title="Upcoming Session" href="/calendar" hrefLabel="All sessions">
          <CalendarIcon className="w-3.5 h-3.5 text-[#9E9B9A]" />
        </SectionHeader>
        <div className="px-5 py-4 bg-[#1D1D22] border border-[#2A2D33] rounded-xl text-center text-xs text-[#9E9B9A]">
          No upcoming scheduled study sessions.
        </div>
      </section>
    );
  }

  // Reminder mechanism pending: no calendar reminder backend exists yet (future phase)
  const handleRemindMe = (e) => {
    e.stopPropagation();
    // Reminder pending: no-op button per Part A item 8 / Part C
  };

  return (
    <section>
      <SectionHeader title="Upcoming Session" href="/calendar" hrefLabel="All sessions">
        <CalendarIcon className="w-3.5 h-3.5 text-[#9E9B9A]" />
      </SectionHeader>

      <div
        onClick={() => router.push(next.roomId ? `/study-rooms/${next.roomId}` : "/calendar")}
        className="flex items-center justify-between px-5 py-4 bg-[#1D1D22] border border-[#2A2D33] rounded-xl hover:border-[#2A2D33] transition-colors duration-150 cursor-pointer"
      >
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
          {next.avatars && next.avatars.length > 0 && (
            <div className="hidden sm:flex -space-x-2">
              {next.avatars.slice(0, 3).map((src, i) => (
                <img key={i} src={src} alt="" className="w-6 h-6 rounded-full border-2 border-[#1D1D22] object-cover" />
              ))}
            </div>
          )}
          <button
            onClick={handleRemindMe}
            className="px-4 py-2 border border-[#2A2D33] hover:border-[#2A2D33] text-[#9E9B9A] hover:text-[#FDFDFD] text-[11px] font-semibold rounded-lg transition-all duration-150"
          >
            Remind me
          </button>
        </div>
      </div>
    </section>
  );
}

function CalendarIcon(props) {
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
function RecentNotes({ notes }) {
  const router = useRouter();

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

      {notes.length === 0 ? (
        <div className="px-4 py-6 bg-[#1D1D22] border border-[#2A2D33] rounded-xl text-center text-xs text-[#9E9B9A]">
          No notes created yet.
        </div>
      ) : (
        <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl divide-y divide-white/[0.04] overflow-hidden">
          {notes.map((note) => (
            <div
              key={note.id}
              onClick={() => router.push(`/notes/${note.id}`)}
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
      )}
    </section>
  );
}

// ─── RIGHT RAIL ───────────────────────────────────────────────────────────────

// Today's Goal (Sourced directly from calendar events & study tasks scheduled for today)
function TodaysGoal({ initialTasks, onTaskUpdated }) {
  const [tasks, setTasks] = useState(initialTasks || []);

  useEffect(() => {
    setTasks(initialTasks || []);
  }, [initialTasks]);

  const doneCount = tasks.filter((t) => t.is_completed || t.completed).length;
  const pct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const toggleTask = async (task, idx) => {
    const newStatus = !(task.is_completed || task.completed);
    // Optimistic update
    setTasks((prev) =>
      prev.map((t, i) => (i === idx ? { ...t, is_completed: newStatus, completed: newStatus } : t))
    );

    let res;
    if (task.isCalendarEvent) {
      res = await updateEvent(task.id, { is_completed: newStatus });
    } else {
      res = await updateTask(task.id, { is_completed: newStatus });
    }

    if (res && !res.success) {
      // Revert on error
      setTasks((prev) =>
        prev.map((t, i) => (i === idx ? { ...t, is_completed: !newStatus, completed: !newStatus } : t))
      );
    } else if (onTaskUpdated) {
      onTaskUpdated();
    }
  };

  return (
    <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-3.5 h-3.5 text-[#B36357]" />
          <span className="text-xs font-semibold text-[#FDFDFD]">Today's Goal</span>
        </div>
        <span className="text-[10px] font-semibold text-[#B36357]">{doneCount}/{tasks.length}</span>
      </div>
      <div className="h-1 bg-[#0D0F12] rounded-full overflow-hidden">
        <div className="h-full bg-[#B36357] rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>

      <div className="space-y-2 pt-0.5">
        {tasks.length === 0 ? (
          <div className="text-center py-2 space-y-1">
            <p className="text-[11px] text-[#9E9B9A]">No goals or sessions scheduled for today in calendar.</p>
            <Link
              href="/calendar"
              className="text-[10px] font-semibold text-[#B36357] hover:underline"
            >
              Open Calendar →
            </Link>
          </div>
        ) : (
          tasks.map((item, i) => {
            const isDone = Boolean(item.is_completed || item.completed);
            return (
              <button
                key={item.id || i}
                onClick={() => toggleTask(item, i)}
                className="w-full flex items-start gap-2.5 text-left group"
              >
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-4 h-4 text-[#9E9B9A]/40 group-hover:text-[#9E9B9A] shrink-0 mt-0.5 transition-colors" />
                )}
                <div className="flex-1 min-w-0">
                  <span className={`text-xs leading-snug block truncate transition-colors ${isDone ? 'text-[#9E9B9A] line-through' : 'text-[#FDFDFD]'}`}>
                    {item.title}
                  </span>
                  {item.subject && (
                    <span className="text-[9px] text-[#9E9B9A] block mt-0.5">{item.subject}</span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

// AI Coach (unified single card)
// AI Coach pending: needs quiz/scoring feature + AI reasoning layer (future phase)
function AiCoach() {
  return (
    <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#B36357]" />
          <span className="text-xs font-semibold text-[#FDFDFD]">AI Coach</span>
        </div>
        {/* Full report unlinked: AI Coach feature pending */}
        <span className="text-[10px] text-[#9E9B9A]/50 cursor-not-allowed">
          Full report →
        </span>
      </div>

      {/* Honest Empty State for AI Coach */}
      <div className="p-3 bg-[#0D0F12] border border-[#2A2D33] rounded-lg space-y-1 text-center">
        <p className="text-xs font-medium text-[#FDFDFD]">AI Coach Insights Pending</p>
        <p className="text-[10px] text-[#9E9B9A] leading-relaxed">
          Complete quizzes and study sessions to unlock personalized recommendations.
        </p>
      </div>

      {/* Start session unlinked: AI Coach feature pending */}
      <button
        disabled
        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-[#B36357]/40 text-white/50 text-[11px] font-semibold rounded-lg cursor-not-allowed"
      >
        Start session <ArrowRight className="w-3 h-3" />
      </button>
    </div>
  );
}

// Study Progress (compact 2 KPIs)
function StudyProgress({ stats }) {
  const weeklyHours = stats?.weeklyStudyHours || "0.0";
  const streak = stats?.streak || 0;
  const longestStreak = stats?.longestStreak || 0;
  const focusScore = stats?.focusScore || 0;

  return (
    <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#FDFDFD]">This Week</span>
        <Link
          href="/profile"
          className="text-[10px] text-[#9E9B9A] hover:text-[#B36357] transition-colors"
        >
          Analytics →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 bg-[#0D0F12] rounded-lg">
          <p className="text-[9px] text-[#9E9B9A] mb-1">Study hours</p>
          <p className="text-lg font-bold text-[#FDFDFD]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            {weeklyHours}<span className="text-xs font-normal text-[#9E9B9A] ml-0.5">h</span>
          </p>
          <p className="text-[9px] text-[#22C55E] mt-0.5">Active</p>
        </div>
        <div className="p-2.5 bg-[#0D0F12] rounded-lg">
          <p className="text-[9px] text-[#9E9B9A] mb-1">Streak</p>
          <p className="text-lg font-bold text-[#FDFDFD]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            {streak}<span className="text-xs font-normal text-[#9E9B9A] ml-0.5">d</span>
          </p>
          <p className="text-[9px] text-[#22C55E] mt-0.5">Best: {longestStreak}d</p>
        </div>
      </div>
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="flex items-center gap-1.5 text-[#9E9B9A]"><Flame className="w-3 h-3 text-[#22C55E]" /> Focus score</span>
          <span className="font-semibold text-[#FDFDFD]">{focusScore}/100</span>
        </div>
        <div className="h-1 bg-[#0D0F12] rounded-full overflow-hidden">
          <div className="h-full bg-[#B36357] rounded-full" style={{ width: `${Math.min(focusScore, 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

// ─── Live global badge ─────────────────────────────────────────────────────────
function LiveBadge({ globalCount }) {
  return (
    <div className="flex items-center gap-2">
      <LiveDot />
      <span className="text-[11px] font-medium text-[#9E9B9A]">
        <span className="text-[#22C55E] font-semibold">{globalCount}</span> students studying globally right now
      </span>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────
export default function DashboardView({ data, summaryId }) {
  const { profile } = useAuth();
  const router = useRouter();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = profile?.full_name?.split(' ')[0] || profile?.username || 'User';

  return (
    <div className="text-[#FDFDFD] min-h-full">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 xl:px-8 space-y-6 sm:space-y-7">

        {/* ── Page Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#FDFDFD]"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              {greeting}, {firstName}
            </h1>
            <div className="flex items-center gap-4 mt-2">
              {data?.globalActiveCount == null ? <p className="text-xs text-[#9E9B9A]">Live activity unavailable</p> : <LiveBadge globalCount={data.globalActiveCount} />}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/study-rooms/new"
              className="flex items-center gap-2 px-4 py-2 bg-[#B36357] hover:bg-[#C96C5E] text-white text-xs font-semibold rounded-lg transition-colors duration-150"
            >
              <Plus className="w-3.5 h-3.5" /> Create Room
            </Link>
            <Link
              href="/doubt-solver"
              className="flex items-center gap-2 px-4 py-2 border border-[#2A2D33] hover:border-[#2A2D33] text-[#9E9B9A] hover:text-[#FDFDFD] text-xs font-semibold rounded-lg transition-all duration-150"
            >
              <Sparkles className="w-3.5 h-3.5" /> Ask AI
            </Link>
          </div>
        </div>

        <div className="min-w-0"><RevisionPlan key={profile?.id} /></div>
        <div className="min-w-0"><SessionSummaries key={summaryId} initialSession={summaryId} /></div>
        {data?.partial && <p role="status" className="text-sm text-[#9E9B9A]">Some dashboard data is temporarily unavailable.</p>}
        {!data ? (
          <div role="status" className="rounded-xl border border-[#2A2D33] p-5">
            <p>Dashboard data is temporarily unavailable.</p>
            <button className="mt-3 text-[#E19C90]" onClick={() => router.refresh()}>Retry dashboard</button>
          </div>
        ) : <>
        {/* ── Resume last session banner ── */}
        <ResumeLastSession lastSession={data?.lastSession} />

        {/* ── 70 / 30 workspace split ── */}
        <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12 xl:items-start">

          {/* ── LEFT — 70% ── */}
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:col-span-8 xl:grid-cols-2">
            <div className="min-w-0 sm:col-span-2"><LiveStudyRooms
              rooms={data?.liveRooms || []}
              totalStudying={data?.liveRooms?.reduce((a, r) => a + r.count, 0) || 0}
            /></div>
            <div className="min-w-0"><ContinueStudying subjects={data?.continueSubjects || []} /></div>
            <div className="min-w-0"><UpcomingSession next={data?.upcomingSession} /></div>
            <div className="min-w-0"><RecentNotes notes={data?.recentNotes || []} /></div>
          </div>

          {/* ── RIGHT RAIL — 30% ── */}
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:sticky xl:top-6 xl:col-span-4 xl:grid-cols-1">
            <div className="min-w-0"><TodaysGoal
              initialTasks={data?.todayTasks || []}
              onTaskUpdated={() => router.refresh()}
            /></div>
            <div className="min-w-0"><AiCoach /></div>
            <div className="min-w-0"><FriendsOnline /><StudyPartners /></div>
            <div className="min-w-0"><StudyProgress stats={data?.weeklyStats} /></div>
          </div>

        </div>
        </>}
      </div>
    </div>
  );
}

function StudyPartners() {
  const [partners, setPartners] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    import('@/app/actions/partners').then(({ getStudyPartners }) => {
      getStudyPartners().then(({ data }) => {
        setPartners(data || []);
        setLoading(false);
      });
    });
  }, []);

  const onlineCount = partners.filter((p) => p.online).length;

  return (
    <div className="bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-[#9E9B9A]" />
          <span className="text-xs font-semibold text-[#FDFDFD]">Study Partners</span>
        </div>
        <span className="text-[10px] font-medium text-[#9E9B9A]">
          {loading ? '—' : `${onlineCount} online`}
        </span>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="flex items-center gap-2 animate-pulse">
              <div className="w-7 h-7 rounded-full bg-[#2A2D33]" />
              <div className="flex-1 space-y-1">
                <div className="h-2.5 w-24 bg-[#2A2D33] rounded" />
                <div className="h-2 w-16 bg-[#2A2D33] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : partners.length === 0 ? (
        <div className="py-3 text-center">
          <p className="text-xs text-[#9E9B9A]">No study partners yet.</p>
          <p className="text-[10px] text-[#737171] mt-0.5">
            Find partners in AI Matching.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {partners.slice(0, 4).map((p) => (
            <div key={p.id} className="flex items-center gap-2.5">
              <div className="relative shrink-0">
                <div className="w-7 h-7 rounded-full bg-[#B36357]/20 flex items-center justify-center text-[10px] font-bold text-[#B36357]">
                  {p.name?.[0]?.toUpperCase() || '?'}
                </div>
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#1D1D22] ${
                    p.online ? 'bg-[#22C55E]' : 'bg-[#3A3D43]'
                  }`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-[#FDFDFD] truncate">{p.name}</p>
                <p className="text-[9px] text-[#737171]">
                  {p.online ? 'Online now' : 'Offline'}
                </p>
              </div>
            </div>
          ))}
          {partners.length > 4 && (
            <p className="text-[10px] text-[#737171] text-center pt-1">
              +{partners.length - 4} more
            </p>
          )}
        </div>
      )}

      <Link
        href="/ai-matching"
        className="w-full text-[10px] font-medium text-[#9E9B9A] hover:text-[#FDFDFD] py-1.5 border border-[#2A2D33] hover:border-[#B36357]/30 rounded-lg flex items-center justify-center gap-1.5 transition-colors duration-150"
      >
        <Plus className="w-3.5 h-3.5" /> Find study partners
      </Link>
    </div>
  );
}
