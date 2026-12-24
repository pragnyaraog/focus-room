"use client";

import React, { useState, useMemo, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import MatchingHeader from '@/components/matching/MatchingHeader';
import MatchingFilters from '@/components/matching/MatchingFilters';
import MatchList from '@/components/matching/MatchList';
import MatchDetailPanel from '@/components/matching/MatchDetailPanel';
import PartnerRequestsPanel from '@/components/matching/PartnerRequestsPanel';
import InviteModal from '@/components/matching/InviteModal';
import ChatDrawer from '@/components/matching/ChatDrawer';
import Toast from '@/components/common/Toast';
import { useAuth } from '@/context/AuthContext';
import { useStudyPartners } from '@/hooks/use-study-partners';
import {
  getMyMatches,
  getMatchDetail,
  inviteToStudy,
  respondToStudyInvite,
  startChatWithMatch,
  generateMatches,
} from '@/app/actions/matching';

const STATUS_OPTIONS = ['All Status', 'Pending', 'Accepted', 'Rejected', 'Expired'];

function AiStudyMatchingContent() {
  const router = useRouter();
  const { user } = useAuth();

  // ── Partner system (realtime) ────────────────────────────────────────────
  const {
    incoming,
    outgoing,
    sendRequest,
    acceptRequest,
    declineRequest,
    cancelRequest,
    removePartner,
    getRelationship,
  } = useStudyPartners(user?.id);

  // ── Data ─────────────────────────────────────────────────────────────────
  const searchParams = useSearchParams();
  const chatParamUserId = searchParams.get('chat');

  // --- Data: full list fetched once from server ---
  const [allStudents, setAllStudents] = useState([]);

  // ── Filters ──────────────────────────────────────────────────────────────
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('All Subjects');
  const [status, setStatus] = useState('All Status');

  // ── Selection ─────────────────────────────────────────────────────────────
  const [selectedId, setSelectedId] = useState(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const clearSubjectCustomRef = useRef(null);

  // ── Async state ───────────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // ── Modal / Drawer ────────────────────────────────────────────────────────
  const [inviteModalStudent, setInviteModalStudent] = useState(null);
  const [chatDrawerStudent, setChatDrawerStudent] = useState(null);

  // ── Toast ─────────────────────────────────────────────────────────────────
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  const showToast = (msg) => {
    setToastMessage(msg);
    setToastOpen(true);
  };

  // ── Fetch matches ─────────────────────────────────────────────────────────
  const loadMatches = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const res = await getMyMatches();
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

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  // ── Check ?chat=[userId] query param to auto-open ChatDrawer ───────────
  useEffect(() => {
    if (!chatParamUserId) return;

    async function openTargetChat() {
      // 1. Check if student already exists in allStudents
      const foundInList = allStudents.find(
        (s) => s.id === chatParamUserId || s.user_id === chatParamUserId || s.matchId === chatParamUserId
      );

      if (foundInList) {
        setChatDrawerStudent(foundInList);
        setSelectedId(foundInList.id);
      } else {
        // 2. Fetch match detail dynamically
        try {
          const detailRes = await getMatchDetail(chatParamUserId);
          if (detailRes?.data) {
            setChatDrawerStudent(detailRes.data);
            setSelectedId(detailRes.data.id);
          }
        } catch (err) {
          console.error('[AiStudyMatchingPage] openTargetChat error:', err);
        }
      }
    }

    openTargetChat();
  }, [chatParamUserId, allStudents]);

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
      result = result.filter((student) => student.status === status.toLowerCase());
    }

    return result;
  }, [allStudents, query, subject, status]);

  const subjectOptions = useMemo(() => {
    const set = new Set();
    allStudents.forEach((student) => {
      (student.subjects || []).forEach((sub) => {
        if (sub && sub.trim()) set.add(sub.trim());
      });
    });
    const dynamicList = Array.from(set).sort();
    return ['All Subjects', ...dynamicList];
  }, [allStudents]);

  // ── Keep selectedId in sync ───────────────────────────────────────────────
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

  // ── Partner state for selected student ────────────────────────────────────
  const selectedRelationship = useMemo(() => {
    if (!selectedStudent) return 'none';
    return getRelationship(selectedStudent.user_id);
  }, [selectedStudent, getRelationship]);

  const selectedRequestId = useMemo(() => {
    if (!selectedStudent) return null;
    if (selectedRelationship === 'request_sent') {
      return outgoing.find((r) => r.receiver_id === selectedStudent.user_id)?.id || null;
    }
    if (selectedRelationship === 'request_received') {
      return incoming.find((r) => r.sender_id === selectedStudent.user_id)?.id || null;
    }
    return null;
  }, [selectedStudent, selectedRelationship, incoming, outgoing]);

  // ── Handlers ──────────────────────────────────────────────────────────────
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
    const res = await inviteToStudy(student.matchId, message);
    if (res.success) {
      showToast(`Invite sent to ${student.name}!`);
      loadMatches();
    } else {
      showToast(res.error || 'Failed to send invite.');
    }
  };

  const handleRespond = async (student, accept) => {
    const result = await respondToStudyInvite(student.matchId, accept);
    showToast(result.success ? (accept ? 'Invitation accepted.' : 'Invitation declined.') : 'Could not respond to the invitation.');
    if (result.success) {
      setChatDrawerStudent((current) => current?.id === student.id
        ? { ...current, canRespond: false, status: accept ? 'accepted' : 'rejected' }
        : current);
      loadMatches();
    }
  };

  const handleSchedule = async (student) => {
    if (!student) return;
    showToast(`Creating private study session with ${student.name}...`);
    const res = await startChatWithMatch(student.matchId);
    if (res.success && res.roomId) {
      router.push(`/study-rooms/${res.roomId}`);
    } else {
      showToast(res.error || 'Failed to create session.');
    }
  };

  const handleMessageSent = useCallback(() => {
    loadMatches();
  }, [loadMatches]);

  const handleRetry = () => loadMatches();

  const handleQuickSetup = async () => {
    showToast('Add your own subjects and study preferences in Profile settings.');
    router.push('/settings');
  };

  const handleClearFilters = () => {
    setQuery('');
    setSubject('All Subjects');
    setStatus('All Status');
    if (clearSubjectCustomRef.current) clearSubjectCustomRef.current();
  };

  // ── Partner action handlers ───────────────────────────────────────────────
  const handleSendRequest = async (student) => {
    if (!student) return;
    setActionLoading(true);
    const res = await sendRequest(student.user_id);
    showToast(res.success ? `Partner request sent to ${student.name}!` : (res.error || 'Failed to send request.'));
    setActionLoading(false);
  };

  const handleAcceptRequest = async (requestId) => {
    setActionLoading(true);
    const res = await acceptRequest(requestId);
    showToast(res.success ? 'Partner request accepted! 🎉' : (res.error || 'Failed to accept request.'));
    setActionLoading(false);
  };

  const handleDeclineRequest = async (requestId) => {
    setActionLoading(true);
    const res = await declineRequest(requestId);
    showToast(res.success ? 'Request declined.' : (res.error || 'Failed to decline request.'));
    setActionLoading(false);
  };

  const handleCancelRequest = async (requestId) => {
    setActionLoading(true);
    const res = await cancelRequest(requestId);
    showToast(res.success ? 'Request cancelled.' : (res.error || 'Failed to cancel request.'));
    setActionLoading(false);
  };

  const handleRemovePartner = async (partnerUserId) => {
    setActionLoading(true);
    const res = await removePartner(partnerUserId);
    showToast(res.success ? 'Study partner removed.' : (res.error || 'Failed to remove partner.'));
    setActionLoading(false);
  };

  return (
    <div className="min-h-full bg-transparent text-[#FDFDFD]">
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
            const result = await generateMatches();
            showToast(result.error?.message || 'Study partner suggestions updated.');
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

        {/* Partner Requests Panel — only when there are pending requests */}
        {(incoming.length > 0 || outgoing.length > 0) && (
          <PartnerRequestsPanel
            incoming={incoming}
            outgoing={outgoing}
            onAccept={handleAcceptRequest}
            onDecline={handleDeclineRequest}
            onCancel={handleCancelRequest}
          />
        )}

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
              onClearFilters={handleClearFilters}
            />
          </div>

          <div className="hidden lg:block lg:col-span-1 lg:sticky lg:top-6">
            <MatchDetailPanel
              student={selectedStudent}
              onSchedule={handleSchedule}
              onChat={handleChat}
              relationship={selectedRelationship}
              requestId={selectedRequestId}
              onSendRequest={handleSendRequest}
              onCancelRequest={handleCancelRequest}
              onAcceptRequest={handleAcceptRequest}
              onDeclineRequest={handleDeclineRequest}
              onRemovePartner={handleRemovePartner}
              actionLoading={actionLoading}
            onRespond={handleRespond}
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
        onClose={() => {
          setChatDrawerStudent(null);
          // Clear query param if present
          if (chatParamUserId) {
            router.replace('/ai-matching', { scroll: false });
          }
        }}
        onMessageSent={handleMessageSent}
        onRespond={handleRespond}
      />
    </div>
  );
}

export default function AiStudyMatchingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-full bg-transparent p-8 flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#B36357] border-t-transparent" />
      </div>
    }>
      <AiStudyMatchingContent />
    </Suspense>
  );
}
