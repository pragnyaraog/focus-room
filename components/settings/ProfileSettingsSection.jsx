"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AvatarUploader from './AvatarUploader';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { updateProfile, getProfile } from '@/lib/supabase/queries/profile';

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

const AVAILABLE_STYLES = ['Quiet focus', 'Discussion-heavy', 'Morning studier', 'Pomodoro 50/10', 'Night owl', 'Visual learner'];

// Empty defaults — never show mock data for a real user
const INITIAL = {
  name: '',
  email: '',
  bio: '',
  timezone: 'Asia/Kolkata (IST, UTC+5:30)',
  examGoal: 'JEE',
  avatar_url: '',
  username: '',
  study_interests: [],
  study_style: [],
};

function isDirty(current, initial) {
  return JSON.stringify(current) !== JSON.stringify(initial);
}

function buildFormState(profile, userEmail) {
  return {
    name: profile?.full_name || '',
    email: userEmail || '',
    bio: profile?.bio || '',
    timezone: profile?.timezone || 'Asia/Kolkata (IST, UTC+5:30)',
    examGoal: profile?.education_level || 'JEE',
    avatar_url: profile?.avatar_url || '',
    username: profile?.username || '',
    study_interests: Array.isArray(profile?.study_interests) ? profile.study_interests : [],
    study_style: Array.isArray(profile?.study_style) ? profile.study_style : [],
  };
}


export default function ProfileSettingsSection({
  showToast,
  simulateSaveError = false,
  isLoading = false,
  initialProfile = null,
  userId = null,
  userEmail = null,
}) {
  const [form, setForm] = useState(() => buildFormState(initialProfile, userEmail));
  const [saved, setSaved] = useState(() => buildFormState(initialProfile, userEmail));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (initialProfile) {
      const state = buildFormState(initialProfile, userEmail);
      setForm(state);
      setSaved(state);
    } else {
      const fetchProfileData = async () => {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.id) {
          const { data } = await getProfile(supabase, user.id);
          if (data) {
            const state = buildFormState(data, user.email);
            setForm(state);
            setSaved(state);
          }
        }
      };
      fetchProfileData();
    }
  }, [initialProfile, userEmail]);

  const dirty = isDirty(form, saved);

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    setSaving(true);
    setSaveError('');

    if (simulateSaveError) {
      await new Promise(r => setTimeout(r, 600));
      setSaving(false);
      setSaveError("Couldn't save — try again.");
      setForm({ ...saved });
      return;
    }

    const supabase = createClient();
    let currentUserId = userId;
    if (!currentUserId) {
      const { data: { user } } = await supabase.auth.getUser();
      currentUserId = user?.id;
    }

    if (!currentUserId) {
      setSaving(false);
      setSaveError('User session not found.');
      return;
    }

    // Only update fields that exist in the profiles table:
    // full_name, username, bio, study_interests, study_style, education_level, timezone
    const updates = {
      full_name: form.name,
      bio: form.bio,
      timezone: form.timezone,
      education_level: form.examGoal,
      study_interests: Array.isArray(form.study_interests) ? form.study_interests : [],
      study_style: Array.isArray(form.study_style) ? form.study_style : [],
    };

    if (form.username) {
      updates.username = form.username;
    }

    const { error } = await updateProfile(supabase, currentUserId, updates);

    setSaving(false);

    if (error) {
      setSaveError(error.message || "Couldn't save — try again.");
      return;
    }

    setSaved({ ...form });
    showToast?.('Profile updated', 'success');
    router.refresh();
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
        currentAvatar={form.avatar_url || undefined}
        name={form.name}
        userId={userId}
        onSave={(newAvatarUrl) => {
          setForm(f => ({ ...f, avatar_url: newAvatarUrl }));
          setSaved(s => ({ ...s, avatar_url: newAvatarUrl }));
          showToast?.('Avatar updated', 'success');
          router.refresh();
        }}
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

        {/* Subjects */}
        <div>
          <label htmlFor="ps-new-subject" className={labelClass}>Subjects</label>
          <div className="flex flex-wrap gap-2">
            {form.study_interests.map(subject => {
              const isActive = form.study_interests.includes(subject);
              return (
                <button
                  key={subject}
                  type="button"
                  onClick={() => {
                    setForm(f => ({
                      ...f,
                      study_interests: isActive ? f.study_interests.filter(s => s !== subject) : f.study_interests,
                    }));
                  }}
                  className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#B36357]/20 border-[#B36357] text-[#FDFDFD]'
                      : 'bg-transparent border-[#2A2D33] text-[#737171] hover:border-[#9E9B9A] hover:text-[#9E9B9A]'
                  }`}
                >
                  {subject}<span aria-hidden="true" className="ml-1.5 opacity-60">×</span>
                </button>
              );
            })}
          </div>
          <form className="mt-2 flex gap-2" onSubmit={(event) => {
            event.preventDefault();
            const value = newSubject.trim();
            if (!value) return;
            setForm((current) => current.study_interests.some((item) => item.toLocaleLowerCase() === value.toLocaleLowerCase())
              ? current : { ...current, study_interests: [...current.study_interests, value] });
            setNewSubject('');
          }}>
            <input id="ps-new-subject" aria-label="Add a subject or topic" value={newSubject} onChange={(event) => setNewSubject(event.target.value)} maxLength={80} placeholder="Add a subject or topic" className={inputClass} />
            <button type="submit" className="rounded-lg border border-[#2A2D33] px-3 text-xs font-semibold text-[#FDFDFD] hover:border-[#B36357] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B36357]">Add</button>
          </form>
        </div>

        {/* Study Style */}
        <div>
          <label className={labelClass}>Study Style</label>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_STYLES.map(style => {
              const isActive = form.study_style.includes(style);
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => {
                    setForm(f => ({
                      ...f,
                      study_style: isActive
                        ? f.study_style.filter(s => s !== style)
                        : [...f.study_style, style],
                    }));
                  }}
                  className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#B36357]/20 border-[#B36357] text-[#FDFDFD]'
                      : 'bg-transparent border-[#2A2D33] text-[#737171] hover:border-[#9E9B9A] hover:text-[#9E9B9A]'
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>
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

