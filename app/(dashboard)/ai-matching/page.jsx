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

  const showToast = (msg) => {
    setToastMessage(msg);
    setToastOpen(true);
  };

  // ── Fetch ALL profiles once ──────────────────────────────────────────────
  const loadMatches = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const res = await getMyMatches(); // returns all profiles sorted by last interaction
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

  // ── Dynamic subject options from real prefs only ──
  const subjectOptions = useMemo(() => {
    const set = new Set();
    allStudents.forEach((student) => {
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

  const handleMessageSent = useCallback((student) => {
    loadMatches();
  }, [loadMatches]);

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
    if (clearSubjectCustomRef.current) clearSubjectCustomRef.current();
  };

  return (
    <div className="min-h-full bg-[#0D0F12] blueprint-grid text-[#FDFDFD]">
      <Toast
        open={toastOpen}
        onOpenChange={setToastOpen}
        message={toastMessage}
      />

      <div className="max-w-[1400px] mx-auto px-4 py-6 md:px-6 md:py-8 space-y-6">
        <MatchingHeader
          studentCount={allStudents.length}
          onGenerate={async () => {
            setIsGenerating(true);
            showToast('Refreshed match scores with AI...');
            await generateMatches();
            setIsGenerating(false);
            loadMatches();
          }}
          isGenerating={isGenerating}
        />

        <MatchingFilters
          query={query}
          onQueryChange={setQuery}
          subject={subject}
          onSubjectChange={setSubject}
          subjectOptions={subjectOptions}
          status={status}
          onStatusChange={setStatus}
          statusOptions={STATUS_OPTIONS}
          onClearFilters={handleClearFilters}
          clearSubjectCustomRef={clearSubjectCustomRef}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <MatchList
              students={students}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onChat={handleChat}
              onInvite={handleInvite}
              isLoading={isLoading}
              hasError={hasError}
              setupRequired={setupRequired}
              onRetry={handleRetry}
              onQuickSetup={handleQuickSetup}
            />
          </div>

          <div className="hidden lg:block lg:col-span-1 lg:sticky lg:top-6">
            <MatchDetailPanel
              student={selectedStudent}
              onSchedule={handleSchedule}
            />
          </div>
        </div>
      </div>

      <InviteModal
        student={inviteModalStudent}
        open={Boolean(inviteModalStudent)}
        onClose={() => setInviteModalStudent(null)}
        onSendInvite={handleSendInvite}
      />

      <ChatDrawer
        student={chatDrawerStudent}
        open={Boolean(chatDrawerStudent)}
        onClose={() => setChatDrawerStudent(null)}
        onMessageSent={handleMessageSent}
      />
    </div>
  );
}