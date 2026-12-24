'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createRoom } from '@/app/actions/rooms';
import {
  ArrowLeft,
  Lock,
  Globe,
  Users,
  BookOpen,
  Tag,
} from 'lucide-react';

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
  const [subject, setSubject]       = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [language, setLanguage]     = useState('English');
  const [customLanguage, setCustomLanguage] = useState('');
  const [maxMembers, setMaxMembers] = useState(8);
  const [customMax, setCustomMax]   = useState('');
  const [description, setDescription] = useState('');

  /* Room settings */
  const [visibility, setVisibility] = useState('public'); // 'public' | 'private'

  /* Submission */
  const [error, setError]           = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess]   = useState(false);

  /* ── Derived values ─────────────────────────────────────────── */
  const resolvedSubject  = subject.trim();
  const resolvedLanguage = language === 'Other' ? customLanguage.trim() : language;
  const resolvedMax      = maxMembers === 'other' ? Number(customMax) || 0 : Number(maxMembers);


  /* ── Submit ─────────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim())           return setError('Please enter a room name.');
    if (!resolvedSubject)       return setError('Please specify a subject.');
    if (!description.trim())    return setError('Please enter a description.');
    if (language === 'Other' && !customLanguage.trim())
                                return setError('Please enter a custom language.');
    if (maxMembers === 'other' && (!customMax || isNaN(Number(customMax)) || Number(customMax) < 2))
                                return setError('Please enter a valid participant count (min 2).');

    setIsSubmitting(true);

    const result = await createRoom({
      name:        name.trim(),
      description: description.trim(),
      subject:     resolvedSubject,
      is_private:  visibility === 'private',
      max_members: resolvedMax,
      difficulty,
      language:    resolvedLanguage,
    });

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error.message || 'Could not create the room. Please try again.');
      return;
    }

    setIsSuccess(true);
    setTimeout(() => {
      router.push('/study-rooms');
    }, 1200);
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
            <label htmlFor="study-room-name" className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Room Name
            </label>
            <input
              type="text"
              id="study-room-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
              placeholder="e.g., Study Session Review"
              maxLength={60}
            />
          </div>

          {/* Subject */}
          <div className="space-y-1.5">
            <label htmlFor="study-room-subject" className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Subject
            </label>
            <input
              type="text"
              id="study-room-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={inputCls}
              placeholder="Enter a subject or topic"
              maxLength={100}
              required
            />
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
