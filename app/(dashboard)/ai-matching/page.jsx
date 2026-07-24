"use client";

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import MatchingHeader from '@/components/matching/MatchingHeader';
import MatchingFilters from '@/components/matching/MatchingFilters';
import MatchList from '@/components/matching/MatchList';
import MatchDetailPanel from '@/components/matching/MatchDetailPanel';
import InviteModal from '@/components/matching/InviteModal';
import ChatDrawer from '@/components/matching/ChatDrawer';
import Toast from '@/components/common/Toast';
import {
  getMyMatches,
  inviteToStudy,
  startChatWithMatch,
  updateMatchPreferences,
  generateMatches,
} from '@/app/actions/matching';

const STATUS_OPTIONS = ['All Status', 'Online', 'Offline'];

export default function AiStudyMatchingPage() {
  const router = useRouter();

  // --- Data: full list fetched once from server ---
  const [allStudents, setAllStudents] = useState([]);

  // --- Filter state (all client-side) ---
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('All Subjects');
  const [status, setStatus] = useState('All Status');

  // --- Selection ---
  const [selectedId, setSelectedId] = useState(null);
  const [setupRequired, setSetupRequired] = useState(false);

  // Ref to clear custom subject input in MatchingFilters from parent
  const clearSubjectCustomRef = useRef(null);

  // --- Async state ---
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // --- Modal / Drawer state ---
  const [inviteModalStudent, setInviteModalStudent] = useState(null);
  const [chatDrawerStudent, setChatDrawerStudent] = useState(null);

  // --- Toast state ---
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  // ── Fetch ALL profiles once ──────────────────────────────────────────────
  const loadMatches = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const res = await getMyMatches(); // no filters — returns all profiles
      if (res.error) {
        setHasError(true);
      } else {
        setAllStudents(res.data || []);
        setSetupRequired(Boolean(res.setupRequired));
      }
    } catch (err) {
      console.error('[AiStudyMatchingPage] loadMatches error:', err);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch once on mount
  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  // ── Client-side filter (instant, no re-fetch) ────────────────────────────
  const students = useMemo(() => {
    let result = allStudents;

    if (query.trim()) {
      const q = query.toLowerCase().trim();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.subjects || []).some((sub) => sub.toLowerCase().includes(q))
      );
    }

    if (subject && subject !== 'All Subjects') {
      // Use includes() so 'Mathematics' matches 'Applied Mathematics' etc.
      result = result.filter((s) =>
        (s.subjects || []).some(
          (sub) =>
            sub.toLowerCase().includes(subject.toLowerCase()) ||
            subject.toLowerCase().includes(sub.toLowerCase())
        )
      );
    }

    if (status && status !== 'All Status') {
      if (status === 'Online') result = result.filter((s) => s.online === true);
      else if (status === 'Offline') result = result.filter((s) => s.online === false);
    }

    return result;
  }, [allStudents, query, subject, status]);

  // ── Dynamic subject options from real prefs only (no fallback subjects) ──
  const subjectOptions = useMemo(() => {
    const set = new Set();
    allStudents.forEach((student) => {
      // Only include subjects if the profile has MORE than the bare fallback
      // The fallback is ['Physics', 'Mathematics'] — skip if that's all they have
      const subs = student.subjects || [];
      subs.forEach((sub) => {
        if (sub && sub.trim()) set.add(sub.trim());
      });
    });
    const dynamicList = Array.from(set).sort();
    if (dynamicList.length === 0) {
      return ['All Subjects', 'Physics', 'Mathematics', 'Chemistry', 'Computer Science'];
    }
    return ['All Subjects', ...dynamicList];
  }, [allStudents]);

  // ── Keep selectedId valid when filtered list changes ────────────────────
  useEffect(() => {
    if (students.length > 0) {
      const exists = students.some((s) => s.id === selectedId);
      if (!exists) setSelectedId(students[0].id);
    } else {
      setSelectedId(null);
    }
  }, [students, selectedId]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedId) || null,
    [students, selectedId]
  );

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleChat = (student) => {
    if (!student) return;
    setChatDrawerStudent(student);
  };

  const handleInvite = (student) => {
    setInviteModalStudent(student);
  };

  const handleSendInvite = async (student, message) => {
    setInviteModalStudent(null);
    showToast(`Sending invite to ${student.name}...`);
    const res = await inviteToStudy(student.id || student.matchId, message);
    if (res.success) {
      showToast(`Invite sent to ${student.name}!`);
      loadMatches();
    } else {
      showToast(res.error || `Failed to send invite.`);
    }
  };

  const handleSchedule = async (student) => {
    if (!student) return;
    showToast(`Creating private study session with ${student.name}...`);
    const res = await startChatWithMatch(student.id || student.matchId);
    if (res.success && res.roomId) {
      router.push(`/study-rooms/${res.roomId}`);
    } else {
      showToast(res.error || `Failed to create session.`);
    }
  };

  const handleRetry = () => loadMatches();

  const handleQuickSetup = async () => {
    setIsGenerating(true);
    showToast('Saving study preferences and generating AI matches...');
    await updateMatchPreferences({
      subjects: ['Physics', 'Mathematics', 'Chemistry'],
      exam: 'JEE',
      languages: ['English', 'Hindi'],
      availability: 'Daily mornings & weekends',
      goals: 'Master problem-solving and concept practice for exams',
    });
    setIsGenerating(false);
    loadMatches();
  };

  const handleClearFilters = () => {
    setQuery('');
    setSubject('All Subjects');
    setStatus('All Status');
    // Also reset custom subject input in MatchingFilters
    if (clearSubjectCustomRef.current) clearSubjectCustomRef.current();
  };

  const showToast = (message) => {
    setToastMessage(message);
    setToastOpen(true);
  };

  const hasActiveFilter =
    query.trim() !== '' ||
    subject !== 'All Subjects' ||
    status !== 'All Status';

  return (
    <div className="min-h-screen bg-transparent text-[#FDFDFD]">
      <div className="max-w-[1400px] mx-auto px-6 md:px-12 py-10">
        {/* Header Breadcrumbs & Typography */}
        <MatchingHeader />

        {/* Filters bar */}
        <MatchingFilters
          query={query}
          setQuery={setQuery}
          subject={subject}
          setSubject={setSubject}
          status={status}
          setStatus={setStatus}
          subjectOptions={subjectOptions}
          statusOptions={STATUS_OPTIONS}
          clearCustomRef={clearSubjectCustomRef}
        />

        {/* Responsive Grid layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-8 items-start">
          {/* Left Column: Matches List */}
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider uppercase text-[#737171] mb-4">
              {hasActiveFilter
                ? `SHOWING ${students.length} OF ${allStudents.length} PROFILES`
                : `ALL STUDY PARTNERS (${allStudents.length})`}
            </p>

            {setupRequired ? (
              <div className="rounded-xl border-2 border-[#2A2D33] bg-[#1D1D22] p-10 text-center flex flex-col items-center justify-center">
                <Sparkles className="h-8 w-8 text-[#B36357] mb-3 animate-pulse" />
                <h3 className="text-base font-bold text-[#FDFDFD] mb-1">
                  Complete Your Profile to Get Matched
                </h3>
                <p className="text-xs text-[#737171] mb-5 max-w-md">
                  Set your subjects, target exam, and preferred languages so our AI algorithm can
                  pair you with compatible study partners!
                </p>
                <button
                  onClick={handleQuickSetup}
                  disabled={isGenerating}
                  className="rounded-lg bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] text-xs font-bold px-5 py-2.5 transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
                >
                  {isGenerating
                    ? 'Generating Matches...'
                    : 'Quick Match Setup (Physics, Math, Chemistry)'}
                </button>
              </div>
            ) : (
              <MatchList
                students={students}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onChat={handleChat}
                onInvite={handleInvite}
                isLoading={isLoading}
                hasError={hasError}
                onRetry={handleRetry}
                onClearFilters={handleClearFilters}
              />
            )}
          </div>

          {/* Right Column: Sticky Detail Panel */}
          <div className="lg:sticky lg:top-10 space-y-6">
            <MatchDetailPanel
              student={selectedStudent}
              onSchedule={handleSchedule}
            />
          </div>
        </div>
      </div>

      {/* Slide-in Chat Drawer */}
      <ChatDrawer
        student={chatDrawerStudent}
        open={chatDrawerStudent !== null}
        onClose={() => setChatDrawerStudent(null)}
      />

      {/* Invite Modal dialog */}
      <InviteModal
        student={inviteModalStudent}
        open={inviteModalStudent !== null}
        onOpenChange={(open) => {
          if (!open) setInviteModalStudent(null);
        }}
        onSendInvite={handleSendInvite}
      />

      {/* Global Action Toast Notification */}
      <Toast
        message={toastMessage}
        open={toastOpen}
        onClose={() => setToastOpen(false)}
      />
    </div>
  );
}