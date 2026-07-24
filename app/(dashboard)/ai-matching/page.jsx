"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import MatchingHeader from '@/components/matching/MatchingHeader';
import MatchingFilters from '@/components/matching/MatchingFilters';
import MatchList from '@/components/matching/MatchList';
import MatchDetailPanel from '@/components/matching/MatchDetailPanel';
import PreviousMatchesCard from '@/components/matching/PreviousMatchesCard';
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

export default function AiStudyMatchingPage({
  isLoading: initialIsLoading = false,
  hasError: initialHasError = false,
}) {
  const router = useRouter();

  // Filters & selection state
  const [students, setStudents] = useState([]);
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('All Subjects');
  const [status, setStatus] = useState('All Status');
  const [selectedId, setSelectedId] = useState(null);
  const [setupRequired, setSetupRequired] = useState(false);

  // Async state
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(initialHasError);
  const [isGenerating, setIsGenerating] = useState(false);

  // Modal / Drawer state
  const [inviteModalStudent, setInviteModalStudent] = useState(null);
  const [chatDrawerStudent, setChatDrawerStudent] = useState(null);
  const [chatRoomId, setChatRoomId] = useState(null);

  // Toast state
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  // Fetch real matches from server action
  const loadMatches = async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const res = await getMyMatches({ query, subject, status });
      if (res.error) {
        setHasError(true);
      } else {
        setStudents(res.data || []);
        setSetupRequired(Boolean(res.setupRequired));
      }
    } catch (err) {
      console.error('[AiStudyMatchingPage] loadMatches error:', err);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, [query, subject, status]);

  // Compute dynamic subject options from fetched students
  const subjectOptions = useMemo(() => {
    const set = new Set();
    students.forEach((student) => {
      (student.subjects || []).forEach((sub) => set.add(sub));
    });
    const dynamicList = Array.from(set);
    if (dynamicList.length === 0) {
      return ['All Subjects', 'Physics', 'Mathematics', 'Chemistry', 'Computer Science'];
    }
    return ['All Subjects', ...dynamicList];
  }, [students]);

  // Sync selectedId with current students list
  useEffect(() => {
    if (students.length > 0) {
      const exists = students.some((s) => s.id === selectedId);
      if (!exists) {
        setSelectedId(students[0].id);
      }
    } else {
      setSelectedId(null);
    }
  }, [students, selectedId]);

  // Find currently selected student object
  const selectedStudent = useMemo(() => {
    return students.find((s) => s.id === selectedId) || null;
  }, [students, selectedId]);

  // Previous matches (filtered from students who have been invited or accepted)
  const previousMatches = useMemo(() => {
    return students
      .filter((s) => s.status === 'invited' || s.status === 'accepted')
      .map((s) => ({
        name: s.name,
        timeAgo: s.status === 'invited' ? 'Invite Sent' : 'Connected',
      }));
  }, [students]);

  // Handlers
  const handleChat = async (student) => {
    if (!student) return;
    // Open drawer immediately so user sees it opening
    setChatDrawerStudent(student);
    setChatRoomId(null);
    // Resolve (or create) the private 1-on-1 room in the background
    try {
      const res = await startChatWithMatch(student.id || student.matchId);
      if (res?.success && res?.roomId) {
        setChatRoomId(res.roomId);
      }
    } catch (err) {
      console.error('[handleChat] Could not resolve room:', err);
    }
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

  const handleRetry = () => {
    loadMatches();
  };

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
  };

  const showToast = (message) => {
    setToastMessage(message);
    setToastOpen(true);
  };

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
        />

        {/* Responsive Grid layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-8 items-start">
          {/* Left Column: Matches List */}
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider uppercase text-[#737171] mb-4">
              RECOMMENDED STUDY PARTNERS ({students.length})
            </p>

            {setupRequired ? (
              <div className="rounded-xl border-2 border-[#2A2D33] bg-[#1D1D22] p-10 text-center flex flex-col items-center justify-center">
                <Sparkles className="h-8 w-8 text-[#B36357] mb-3 animate-pulse" />
                <h3 className="text-base font-bold text-[#FDFDFD] mb-1">
                  Complete Your Profile to Get Matched
                </h3>
                <p className="text-xs text-[#737171] mb-5 max-w-md">
                  Set your subjects, target exam, and preferred languages so our AI algorithm can pair you with compatible study partners!
                </p>
                <button
                  onClick={handleQuickSetup}
                  disabled={isGenerating}
                  className="rounded-lg bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] text-xs font-bold px-5 py-2.5 transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
                >
                  {isGenerating ? 'Generating Matches...' : 'Quick Match Setup (Physics, Math, Chemistry)'}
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

          {/* Right Column: Sticky Detail Panel & Previous Matches */}
          <div className="lg:sticky lg:top-10 space-y-6">
            <MatchDetailPanel
              student={selectedStudent}
              onSchedule={handleSchedule}
            />
            <PreviousMatchesCard matches={previousMatches} />
          </div>
        </div>
      </div>

      {/* Slide-in Chat Drawer */}
      <ChatDrawer
        student={chatDrawerStudent}
        open={chatDrawerStudent !== null}
        onClose={() => { setChatDrawerStudent(null); setChatRoomId(null); }}
        roomId={chatRoomId}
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