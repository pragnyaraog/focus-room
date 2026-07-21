"use client";

import React, { useState, useMemo, useEffect } from 'react';
import MatchingHeader from '@/components/matching/MatchingHeader';
import MatchingFilters from '@/components/matching/MatchingFilters';
import MatchList from '@/components/matching/MatchList';
import MatchDetailPanel from '@/components/matching/MatchDetailPanel';
import PreviousMatchesCard from '@/components/matching/PreviousMatchesCard';
import InviteModal from '@/components/matching/InviteModal';
import ChatDrawer from '@/components/matching/ChatDrawer';
import Toast from '@/components/common/Toast';

// Strictly defined mock students data matching the spec
const STUDENTS = [
  {
    id: 'priya',
    name: 'Priya Sharma',
    match: 94,
    subjects: ['Physics', 'Mathematics'],
    timezone: 'GMT+5:30',
    exam: 'JEE',
    reason:
      'Both studying Thermodynamics and Rotational Dynamics at advanced levels. Overlapping peak focus window is 9:00 AM - 11:00 AM.',
    online: true,
    language: 'English, Hindi',
    availability: 'Daily mornings & weekends',
    strengths: ['Calculus', 'Statics'],
    avatarColor: 'from-[#B36357] to-[#D98B7D]',
  },
  {
    id: 'rohan',
    name: 'Rohan Desai',
    match: 88,
    subjects: ['Chemistry', 'Physics'],
    timezone: 'GMT+5:30',
    exam: 'NEET',
    reason:
      'Both working on Organic Chemistry problem set 4. Similar pace through reaction-mechanism drills this week.',
    online: true,
    language: 'English',
    availability: 'Weekday evenings',
    strengths: ['Reaction Mechanisms', 'Stoichiometry'],
    avatarColor: 'from-[#6B7280] to-[#3F3F46]',
  },
  {
    id: 'ananya',
    name: 'Ananya Iyer',
    match: 82,
    subjects: ['Mathematics', 'Computer Science'],
    timezone: 'GMT+5:30',
    exam: 'AP',
    reason:
      'Both preparing for AP Calculus. Shared weak spot on integration by parts.',
    online: false,
    language: 'English',
    availability: 'Weekend afternoons',
    strengths: ['Integration', 'Series'],
    avatarColor: 'from-[#4C1D95] to-[#312E81]',
  },
  {
    id: 'vikram',
    name: 'Vikram Nair',
    match: 76,
    subjects: ['Computer Science'],
    timezone: 'GMT+5:30',
    exam: 'JEE',
    reason: 'Common interest in branching, loops, and Java optimization.',
    online: false,
    language: 'English, Hindi',
    availability: 'Late nights',
    strengths: ['Java', 'DSA'],
    avatarColor: 'from-[#1F2937] to-[#374151]',
  },
];

const PREVIOUS_MATCHES = [
  { name: 'Rahul V.', timeAgo: '2d ago' },
];

const SUBJECT_OPTIONS = ['All Subjects', 'Physics', 'Mathematics', 'Chemistry', 'Computer Science'];
const STATUS_OPTIONS = ['All Status', 'Online', 'Offline'];

export default function AiStudyMatchingPage({
  isLoading: initialIsLoading = false,
  hasError: initialHasError = false,
}) {
  // Filters & selection state
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('All Subjects');
  const [status, setStatus] = useState('All Status');
  const [selectedId, setSelectedId] = useState(STUDENTS[0]?.id || null);

  // Async simulations state
  const [isLoading, setIsLoading] = useState(initialIsLoading);
  const [hasError, setHasError] = useState(initialHasError);

  // Modal / Drawer state
  const [inviteModalStudent, setInviteModalStudent] = useState(null);
  const [chatDrawerStudent, setChatDrawerStudent] = useState(null);

  // Toast state
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  // Sync testable props changes to local state
  useEffect(() => {
    setIsLoading(initialIsLoading);
  }, [initialIsLoading]);

  useEffect(() => {
    setHasError(initialHasError);
  }, [initialHasError]);

  // Compute filtered students list
  const filteredStudents = useMemo(() => {
    return STUDENTS.filter((student) => {
      // 1. Query filter (case-insensitive name match)
      const matchesQuery = student.name.toLowerCase().includes(query.toLowerCase());

      // 2. Subject filter
      const matchesSubject =
        subject === 'All Subjects' || student.subjects.includes(subject);

      // 3. Status filter
      let matchesStatus = true;
      if (status === 'Online') {
        matchesStatus = student.online === true;
      } else if (status === 'Offline') {
        matchesStatus = student.online === false;
      }

      return matchesQuery && matchesSubject && matchesStatus;
    });
  }, [query, subject, status]);

  // Sync selectedId with the filtered list when the filtered list changes
  useEffect(() => {
    if (filteredStudents.length > 0) {
      // If current selectedId is not in the filtered list, select the first matching student
      const exists = filteredStudents.some((s) => s.id === selectedId);
      if (!exists) {
        setSelectedId(filteredStudents[0].id);
      }
    } else {
      setSelectedId(null);
    }
  }, [filteredStudents, selectedId]);

  // Find currently selected student object
  const selectedStudent = useMemo(() => {
    return STUDENTS.find((s) => s.id === selectedId) || null;
  }, [selectedId]);

  // Handlers
  const handleChat = (student) => {
    setChatDrawerStudent(student);
  };

  const handleInvite = (student) => {
    setInviteModalStudent(student);
  };

  const handleSendInvite = (student, message) => {
    setInviteModalStudent(null);
    setToastMessage(`Invite sent to ${student.name}`);
    setToastOpen(true);
  };

  const handleSchedule = (student) => {
    setToastMessage(`Session request sent to ${student.name}`);
    setToastOpen(true);
  };

  const handleRetry = () => {
    setHasError(false);
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
    }, 800);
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
          subjectOptions={SUBJECT_OPTIONS}
          statusOptions={STATUS_OPTIONS}
        />

        {/* Responsive Grid layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-8 items-start">
          {/* Left Column: Matches List */}
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider uppercase text-[#737171] mb-4">
              RECOMMENDED STUDY PARTNERS ({filteredStudents.length})
            </p>

            <MatchList
              students={filteredStudents}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onChat={handleChat}
              onInvite={handleInvite}
              isLoading={isLoading}
              hasError={hasError}
              onRetry={handleRetry}
              onClearFilters={handleClearFilters}
            />
          </div>

          {/* Right Column: Sticky Detail Panel & Previous Matches */}
          <div className="lg:sticky lg:top-10 space-y-6">
            <MatchDetailPanel
              student={selectedStudent}
              onSchedule={handleSchedule}
            />
            <PreviousMatchesCard matches={PREVIOUS_MATCHES} />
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