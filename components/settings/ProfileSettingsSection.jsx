"use client";

import React, { useState } from 'react';
import AvatarUploader from './AvatarUploader';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

const BIO_LIMIT = 200;

const TIMEZONES = [
  'Asia/Kolkata (IST, UTC+5:30)',
  'America/New_York (EST, UTC-5)',
  'America/Los_Angeles (PST, UTC-8)',
  'Europe/London (GMT, UTC+0)',
  'Asia/Singapore (SGT, UTC+8)',
  'Australia/Sydney (AEDT, UTC+11)',
];

const EXAM_GOALS = ['JEE', 'NEET', 'CAT', 'UPSC', 'AP', 'SAT', 'Other'];

const INITIAL = {
  name: 'Aarav Mehta',
  email: 'aarav@studyroom.ai',
  bio: 'Engineering student from Hyderabad, focused on JEE Advanced. Love physics and collaborative study sessions.',
  timezone: 'Asia/Kolkata (IST, UTC+5:30)',
  examGoal: 'JEE',
};

function isDirty(current, initial) {
  return JSON.stringify(current) !== JSON.stringify(initial);
}

export default function ProfileSettingsSection({ showToast, simulateSaveError = false, isLoading = false }) {
  const [form, setForm] = useState({ ...INITIAL });
  const [saved, setSaved] = useState({ ...INITIAL });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const dirty = isDirty(form, saved);

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    setSaving(true);
    setSaveError('');
    await new Promise(r => setTimeout(r, 600));
    setSaving(false);
    if (simulateSaveError) {
      setSaveError("Couldn't save — try again.");
      setForm({ ...saved }); // revert
      return;
    }
    setSaved({ ...form });
    showToast?.('Profile updated', 'success');
  };

  const inputClass =
    'w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors duration-150';
  const labelClass = 'block text-[10px] font-bold uppercase tracking-wider text-[#737171] mb-1.5';

  if (isLoading) {
    return (
      <section aria-label="Profile settings loading">
        <div className="h-5 w-24 bg-[#2A2D33]/60 animate-pulse rounded mb-6" />
        <div className="flex flex-col gap-3">
          <div className="w-24 h-24 rounded-full bg-[#2A2D33]/60 animate-pulse mb-2" />
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="mb-2">
              <div className="h-3 w-16 bg-[#2A2D33]/60 animate-pulse rounded mb-1.5" />
              <div className={`w-full bg-[#2A2D33]/40 animate-pulse rounded-lg ${i === 3 ? 'h-20' : 'h-9'}`} />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Profile settings">
      <h2 className="text-sm font-bold text-[#FDFDFD] mb-6">Profile</h2>

      {/* Avatar */}
      <AvatarUploader
        name={form.name}
        onSave={() => {}}
      />

      <div className="mt-6 space-y-5">
        {/* Full Name */}
        <div>
          <label htmlFor="ps-name" className={labelClass}>Full Name</label>
          <input
            id="ps-name"
            type="text"
            value={form.name}
            onChange={set('name')}
            className={inputClass}
            placeholder="Your full name"
          />
        </div>

        {/* Email */}
        <div>
          <label htmlFor="ps-email" className={labelClass}>Email Address</label>
          <div className="relative">
            <input
              id="ps-email"
              type="email"
              value={form.email}
              onChange={set('email')}
              className={`${inputClass} pr-24`}
              placeholder="you@example.com"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[10px] font-semibold text-[#22C55E]">
              <CheckCircle2 className="w-3 h-3" />
              Verified
            </span>
          </div>
        </div>

        {/* Bio */}
        <div>
          <label htmlFor="ps-bio" className={labelClass}>Bio</label>
          <div className="relative">
            <textarea
              id="ps-bio"
              rows={3}
              value={form.bio}
              onChange={set('bio')}
              maxLength={BIO_LIMIT}
              className={`${inputClass} resize-none pb-6`}
              placeholder="A short bio about yourself…"
            />
            <span className="absolute bottom-2 right-3 text-[9px] text-[#737171] font-mono select-none">
              {form.bio.length}/{BIO_LIMIT}
            </span>
          </div>
        </div>

        {/* Timezone */}
        <div>
          <label htmlFor="ps-timezone" className={labelClass}>Timezone</label>
          <select
            id="ps-timezone"
            value={form.timezone}
            onChange={set('timezone')}
            className={`${inputClass} appearance-none`}
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23737171' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center' }}
          >
            {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
          </select>
        </div>

        {/* Exam / Goal */}
        <div>
          <label htmlFor="ps-exam" className={labelClass}>Exam / Goal</label>
          <select
            id="ps-exam"
            value={form.examGoal}
            onChange={set('examGoal')}
            className={`${inputClass} appearance-none`}
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23737171' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center' }}
          >
            {EXAM_GOALS.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
      </div>

      {/* Error message */}
      {saveError && (
        <div className="mt-4 flex items-center gap-2 text-[11px] text-[#C15B4E] font-semibold">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {saveError}
        </div>
      )}

      {/* Save button — only visible when dirty */}
      <div
        className={`mt-6 transition-all duration-150 ${dirty ? 'opacity-100 translate-y-0' : 'opacity-0 pointer-events-none translate-y-1'}`}
      >
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !dirty}
          className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] text-xs font-bold transition-colors duration-150 disabled:opacity-50 active:scale-[0.98]"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </section>
  );
}
