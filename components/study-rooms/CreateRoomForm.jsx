'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Lock,
  Globe,
  Clock,
  Calendar,
  Users,
  BookOpen,
  Tag,
} from 'lucide-react';

/* ─── Static options ───────────────────────────────────────────── */
const SUBJECT_OPTIONS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Computer Science',
  'Biology',
  'History',
  'Literature',
  'Economics',
  'Other',
];

const LANGUAGE_OPTIONS = ['English', 'Spanish', 'Hindi', 'French', 'German', 'Other'];

const MAX_MEMBERS_OPTIONS = [
  { label: '2 Members', value: 2 },
  { label: '4 Members', value: 4 },
  { label: '8 Members', value: 8 },
  { label: '15 Members', value: 15 },
  { label: '30 Members', value: 30 },
  { label: 'Other', value: 'other' },
];

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

/* ─── Helpers ──────────────────────────────────────────────────── */
function pad(n) {
  return String(n).padStart(2, '0');
}

/** Build a human-readable scheduled string from date + time parts */
function buildScheduledLabel(date, hour, minute, ampm) {
  if (!date) return 'Scheduled';
  const d = new Date(date + 'T00:00:00');
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const dayNames   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  return `${dayNames[d.getDay()]} ${monthNames[d.getMonth()]} ${d.getDate()} at ${pad(hour)}:${pad(minute)} ${ampm}`;
}

/* ─── Shared input/select classes ─────────────────────────────── */
const inputCls =
  'w-full bg-canvas border border-[#2A2D33] rounded-lg px-3.5 py-2.5 text-sm text-ink placeholder-ink-muted focus:border-accent focus:outline-none transition-colors duration-200';

const selectCls =
  'w-full bg-canvas border border-[#2A2D33] rounded-lg px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none transition-colors duration-200 cursor-pointer';

/* ─── Section wrapper ─────────────────────────────────────────── */
function Section({ icon: Icon, title, children }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-[#2A2D33]/60">
        <Icon className="w-4 h-4 text-accent" />
        <h2 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">{title}</h2>
      </div>
      {children}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Main Component
═══════════════════════════════════════════════════════════════════ */
export default function CreateRoomForm() {
  const router = useRouter();

  /* Basic info */
  const [name, setName]             = useState('');
  const [subject, setSubject]       = useState('Mathematics');
  const [customSubject, setCustomSubject] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [language, setLanguage]     = useState('English');
  const [customLanguage, setCustomLanguage] = useState('');
  const [maxMembers, setMaxMembers] = useState(8);
  const [customMax, setCustomMax]   = useState('');
  const [description, setDescription] = useState('');

  /* Room settings */
  const [visibility, setVisibility] = useState('public'); // 'public' | 'private'
  const [roomCode, setRoomCode]     = useState('');       // auto-generate if empty

  /* Timing */
  const [isLive, setIsLive] = useState(true);
  const [schedDate, setSchedDate]   = useState('');       // YYYY-MM-DD
  const [schedHour, setSchedHour]   = useState(6);        // 1-12
  const [schedMinute, setSchedMinute] = useState(0);      // 0-59
  const [schedAmpm, setSchedAmpm]   = useState('PM');

  /* Submission */
  const [error, setError]           = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess]   = useState(false);

  /* ── Derived values ─────────────────────────────────────────── */
  const resolvedSubject  = subject  === 'Other' ? customSubject.trim()  : subject;
  const resolvedLanguage = language === 'Other' ? customLanguage.trim() : language;
  const resolvedMax      = maxMembers === 'other' ? Number(customMax) || 0 : Number(maxMembers);
  const scheduledLabel   = buildScheduledLabel(schedDate, schedHour, schedMinute, schedAmpm);

  /* Today's date for min attribute */
  const todayStr = new Date().toISOString().split('T')[0];

  /* ── Submit ─────────────────────────────────────────────────── */
  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim())           return setError('Please enter a room name.');
    if (!resolvedSubject)       return setError('Please specify a subject.');
    if (!description.trim())    return setError('Please enter a description.');
    if (!isLive && !schedDate)  return setError('Please select a scheduled date.');
    if (subject === 'Other' && !customSubject.trim())
                                return setError('Please enter a custom subject name.');
    if (language === 'Other' && !customLanguage.trim())
                                return setError('Please enter a custom language.');
    if (maxMembers === 'other' && (!customMax || isNaN(Number(customMax)) || Number(customMax) < 2))
                                return setError('Please enter a valid participant count (min 2).');

    setIsSubmitting(true);

    /* Capture current timestamp */
    const now = new Date();
    const createdAt = now.toISOString();
    const createdLabel = `${pad(now.getHours())}:${pad(now.getMinutes())}  ${now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`;

    setTimeout(() => {
      const code = roomCode.trim() || Math.random().toString(36).slice(2, 8).toUpperCase();

      const newRoom = {
        id:             `room-${Date.now()}`,
        name:           name.trim(),
        subject:        resolvedSubject,
        description:    description.trim(),
        host:           { name: 'You (Host)', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=64&q=80' },
        participants:   [{ id: 'p-host', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=64&q=80' }],
        currentMembers: 1,
        maxMembers:     resolvedMax,
        language:       resolvedLanguage,
        difficulty,
        isLive,
        isPrivate:      visibility === 'private',
        roomCode:       code,
        timer:          isLive ? '00:00:00' : null,
        startTime:      isLive ? null : scheduledLabel,
        createdAt,
        createdLabel,
        aiMatch:        Math.floor(Math.random() * 15) + 85,
      };

      try {
        const stored  = localStorage.getItem('custom_study_rooms');
        const existing = stored ? JSON.parse(stored) : [];
        existing.unshift(newRoom);
        localStorage.setItem('custom_study_rooms', JSON.stringify(existing));
        setIsSuccess(true);
        setTimeout(() => {
          window.open(`/study-rooms/${newRoom.id}`, '_blank');
          router.push('/study-rooms');
        }, 1200);
      } catch {
        setError('Could not save the room. Please try again.');
        setIsSubmitting(false);
      }
    }, 800);
  };

  /* ── Render ─────────────────────────────────────────────────── */
  return (
    <div className="max-w-3xl mx-auto p-4 lg:p-8 pb-24 space-y-6 animate-fade-in">

      {/* Breadcrumb */}
      <div className="space-y-3">
        <Link
          href="/study-rooms"
          className="inline-flex items-center gap-2 text-ink-secondary hover:text-ink text-sm transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          Back to Study Rooms
        </Link>
        <div>
          <h1 className="text-2xl font-heading font-bold text-ink">Create a Study Room</h1>
          <p className="text-sm text-ink-muted mt-1">
            Set up your study session — customise it and invite others.
          </p>
        </div>
      </div>

      {/* Form card */}
      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-[#2A2D33] rounded-xl p-6 shadow-xl shadow-canvas/40 space-y-8"
      >

        {/* ── 1. Basic Info ───────────────────────────────────── */}
        <Section icon={BookOpen} title="Basic Info">

          {/* Room Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Room Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
              placeholder="e.g., Late Night Calculus Review"
              maxLength={60}
            />
          </div>

          {/* Subject */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Subject
            </label>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} className={selectCls}>
              {SUBJECT_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {subject === 'Other' && (
              <input
                type="text"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                className={`${inputCls} mt-2 animate-fade-in`}
                placeholder="Enter subject name…"
                maxLength={40}
              />
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className={`${inputCls} resize-none`}
              placeholder="Describe what you'll study, who can join, and any prerequisites…"
              maxLength={240}
            />
            <p className="text-right text-[11px] text-ink-muted">{description.length}/240</p>
          </div>

        </Section>

        {/* ── 2. Room Settings ────────────────────────────────── */}
        <Section icon={Tag} title="Room Settings">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Language */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                Language
              </label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className={selectCls}>
                {LANGUAGE_OPTIONS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              {language === 'Other' && (
                <input
                  type="text"
                  value={customLanguage}
                  onChange={(e) => setCustomLanguage(e.target.value)}
                  className={`${inputCls} mt-2 animate-fade-in`}
                  placeholder="Enter language name…"
                  maxLength={30}
                />
              )}
            </div>

            {/* Max Participants */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                Max Participants
              </label>
              <select
                value={maxMembers}
                onChange={(e) => {
                  const v = e.target.value;
                  setMaxMembers(v === 'other' ? 'other' : Number(v));
                }}
                className={selectCls}
              >
                {MAX_MEMBERS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              {maxMembers === 'other' && (
                <input
                  type="number"
                  min={2}
                  max={500}
                  value={customMax}
                  onChange={(e) => setCustomMax(e.target.value)}
                  className={`${inputCls} mt-2 animate-fade-in`}
                  placeholder="Enter participant limit…"
                />
              )}
            </div>
          </div>

          {/* Difficulty */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Difficulty Level
            </label>
            <div className="grid grid-cols-3 gap-2 bg-canvas p-1 border border-[#2A2D33] rounded-lg">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`py-2 text-xs font-semibold rounded-md transition-all duration-200 ${
                    difficulty === d
                      ? 'bg-accent text-white shadow-sm shadow-accent/30'
                      : 'text-ink-secondary hover:text-ink hover:bg-white/[0.04]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

        </Section>

        {/* ── 3. Visibility ────────────────────────────────────── */}
        <Section icon={Globe} title="Visibility">

          <div className="grid grid-cols-2 gap-3">
            {/* Public */}
            <button
              type="button"
              onClick={() => setVisibility('public')}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                visibility === 'public'
                  ? 'border-accent bg-accent/8 text-ink'
                  : 'border-[#2A2D33] hover:border-[#3A3D43] text-ink-secondary'
              }`}
            >
              <Globe className={`w-5 h-5 ${visibility === 'public' ? 'text-accent' : 'text-ink-muted'}`} />
              <div className="text-center">
                <p className="text-sm font-semibold leading-tight">Public</p>
                <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">Anyone can discover and join</p>
              </div>
            </button>

            {/* Private */}
            <button
              type="button"
              onClick={() => setVisibility('private')}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                visibility === 'private'
                  ? 'border-accent bg-accent/8 text-ink'
                  : 'border-[#2A2D33] hover:border-[#3A3D43] text-ink-secondary'
              }`}
            >
              <Lock className={`w-5 h-5 ${visibility === 'private' ? 'text-accent' : 'text-ink-muted'}`} />
              <div className="text-center">
                <p className="text-sm font-semibold leading-tight">Private</p>
                <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">Join only with invite code</p>
              </div>
            </button>
          </div>

          {/* Optional custom room code */}
          {visibility === 'private' && (
            <div className="space-y-1.5 animate-fade-in">
              <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                Room Code <span className="normal-case font-normal text-ink-muted">(optional — auto-generated if blank)</span>
              </label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 8))}
                className={inputCls}
                placeholder="e.g., STUDY42"
                maxLength={8}
              />
            </div>
          )}

        </Section>

        {/* ── 4. Session Timing ────────────────────────────────── */}
        <Section icon={Clock} title="Session Timing">

          {/* Toggle */}
          <div className="flex bg-canvas border border-[#2A2D33] p-1 rounded-lg w-fit">
            {[
              { label: '🔴  Live Now', val: true },
              { label: '📅  Schedule', val: false },
            ].map(({ label, val }) => (
              <button
                key={label}
                type="button"
                onClick={() => setIsLive(val)}
                className={`px-5 py-2 text-xs font-semibold rounded-md transition-all duration-200 ${
                  isLive === val
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Scheduled date + time picker */}
          {!isLive && (
            <div className="space-y-4 animate-fade-in">

              {/* Date */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                  Date
                </label>
                <input
                  type="date"
                  value={schedDate}
                  min={todayStr}
                  onChange={(e) => setSchedDate(e.target.value)}
                  className={inputCls}
                  style={{ colorScheme: 'dark' }}
                />
              </div>

              {/* Time — Hour / Minute / AM-PM */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                  Start Time
                </label>
                <div className="flex items-center gap-2">

                  {/* Hour */}
                  <div className="flex-1 space-y-1">
                    <p className="text-[11px] text-ink-muted text-center">Hour</p>
                    <select
                      value={schedHour}
                      onChange={(e) => setSchedHour(Number(e.target.value))}
                      className={selectCls}
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                        <option key={h} value={h}>{pad(h)}</option>
                      ))}
                    </select>
                  </div>

                  <span className="text-ink-muted text-lg font-bold mt-5">:</span>

                  {/* Minute */}
                  <div className="flex-1 space-y-1">
                    <p className="text-[11px] text-ink-muted text-center">Min</p>
                    <select
                      value={schedMinute}
                      onChange={(e) => setSchedMinute(Number(e.target.value))}
                      className={selectCls}
                    >
                      {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                        <option key={m} value={m}>{pad(m)}</option>
                      ))}
                    </select>
                  </div>

                  {/* AM / PM */}
                  <div className="flex-1 space-y-1">
                    <p className="text-[11px] text-ink-muted text-center">AM/PM</p>
                    <div className="grid grid-cols-2 gap-1 bg-canvas border border-[#2A2D33] p-1 rounded-lg">
                      {['AM', 'PM'].map((ap) => (
                        <button
                          key={ap}
                          type="button"
                          onClick={() => setSchedAmpm(ap)}
                          className={`py-2 text-xs font-semibold rounded-md transition-all duration-200 ${
                            schedAmpm === ap
                              ? 'bg-accent text-white'
                              : 'text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {ap}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Preview */}
                {schedDate && (
                  <p className="text-xs text-accent font-medium mt-2">
                    📅 Session starts: {scheduledLabel}
                  </p>
                )}
              </div>
            </div>
          )}

        </Section>

        {/* ── Error ─────────────────────────────────────────────── */}
        {error && (
          <div className="text-sm font-medium text-[#EF4444] text-center bg-[#EF4444]/10 p-3 rounded-lg border border-[#EF4444]/20 animate-fade-in">
            {error}
          </div>
        )}

        {/* ── Submit ────────────────────────────────────────────── */}
        <button
          type="submit"
          disabled={isSubmitting || isSuccess}
          className={`w-full py-3.5 bg-accent text-white text-sm font-bold rounded-lg transition-colors shadow-lg shadow-accent/25 flex items-center justify-center gap-2.5 ${
            isSubmitting || isSuccess ? 'opacity-80 cursor-not-allowed' : 'hover:bg-accent-hover'
          }`}
        >
          {isSuccess ? (
            '✓  Room Created! Redirecting…'
          ) : isSubmitting ? (
            <>
              <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Creating Room…
            </>
          ) : (
            'Create Study Room'
          )}
        </button>

      </form>
    </div>
  );
}
