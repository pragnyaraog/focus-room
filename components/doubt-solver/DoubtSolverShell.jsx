"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Sparkles, AlertCircle, HelpCircle } from 'lucide-react';
import ThreadHistorySidebar from './ThreadHistorySidebar';
import ConversationColumn from './ConversationColumn';
import {
  createDoubtSession,
  getUserDoubtSessions,
  getDoubtSessionMessages,
  deleteDoubtSession,
  askDoubt,
  regenerateDoubt,
} from '@/app/actions/doubt-solver';

/**
 * Assigns a date category label for the sidebar grouping.
 */
function getDateCategory(dateString) {
  const created = new Date(dateString);
  const now = new Date();

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);
  const weekAgo = new Date(todayStart);
  weekAgo.setDate(weekAgo.getDate() - 7);

  if (created >= todayStart) return 'Today';
  if (created >= yesterdayStart) return 'Yesterday';
  if (created >= weekAgo) return 'Previous 7 Days';
  return 'Previous 7 Days';
}

function savedMessage(message) {
  return {
    id: message.id, role: message.sender === 'user' ? 'user' : 'assistant', text: message.content,
    grounding: message.grounding, citationCount: message.citation_count,
    replyToId: message.reply_to_id, answerRevision: message.answer_revision,
    documentIds: message.retrieval_document_ids, preference: message.explanation_preference,
  };
}

export default function DoubtSolverShell({ initialThreadId }) {
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(initialThreadId || '');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);

  // Sync route param threadId changes
  useEffect(() => {
    if (initialThreadId) {
      setActiveThreadId(initialThreadId);
    }
  }, [initialThreadId]);

  // Active inputs states (cached per thread on tab switch)
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [attachedFile, setAttachedFile] = useState(null);
  const [preference, setPreference] = useState('auto');
  const [pending, setPending] = useState(false);
  const turnInFlight = useRef(false);

  const inputRef = useRef(null);

  // Load sessions from Supabase on mount
  useEffect(() => {
    let mounted = true;
    async function loadSessions() {
      setIsLoadingThreads(true);
      const { success, sessions } = await getUserDoubtSessions();
      if (success && mounted) {
        const mapped = sessions.map((s) => ({
          id: s.id,
          roomId: s.room_id,
          title: s.title || 'Untitled Session',
          subject: '',
          dateCategory: getDateCategory(s.created_at),
          messages: [],
          messagesLoaded: false,
          draftText: '',
          draftSubject: '',
          attachedFile: null,
        }));
        setThreads(mapped);
        if (mapped.length > 0 && !initialThreadId) {
          setActiveThreadId(mapped[0].id);
        }
      }
      if (mounted) setIsLoadingThreads(false);
    }
    loadSessions();
    return () => { mounted = false; };
  }, []);

  // Load messages for the active thread when it changes
  useEffect(() => {
    if (!activeThreadId) return;

    const thread = threads.find((t) => t.id === activeThreadId);
    if (!thread || thread.messagesLoaded) return;

    let mounted = true;
    async function loadMessages() {
      const { success, messages } = await getDoubtSessionMessages(activeThreadId);
      if (success && mounted) {
        const mapped = messages.map(savedMessage);
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id === activeThreadId && !t.messagesLoaded) {
              return { ...t, messages: mapped, messagesLoaded: true };
            }
            return t;
          })
        );
      }
    }
    loadMessages();
    return () => { mounted = false; };
  }, [activeThreadId, threads]);

  // Save current drafts before switching thread ID
  const handleSelectThread = (nextThreadId) => {
    if (turnInFlight.current || nextThreadId === activeThreadId) return;

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === activeThreadId) {
          return {
            ...t,
            draftText: query,
            draftSubject: subject,
            draftPreference: preference,
            attachedFile: attachedFile,
          };
        }
        return t;
      })
    );

    setActiveThreadId(nextThreadId);
  };

  // Load new thread draft values on active thread ID shift
  useEffect(() => {
    const targetThread = threads.find((t) => t.id === activeThreadId);
    if (targetThread) {
      setQuery(targetThread.draftText || '');
      setSubject(targetThread.draftSubject || '');
      setPreference(targetThread.draftPreference || 'auto');
      setAttachedFile(targetThread.attachedFile || null);
    }
  }, [activeThreadId]);

  // Find currently active thread object
  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || null;
  }, [threads, activeThreadId]);

  // Handle Thread Deletion
  const handleDeleteThread = async (threadIdToDelete) => {
    if (turnInFlight.current) return;
    setThreads((prev) => prev.filter((t) => t.id !== threadIdToDelete));

    if (activeThreadId === threadIdToDelete) {
      const remaining = threads.filter((t) => t.id !== threadIdToDelete);
      if (remaining.length > 0) {
        setActiveThreadId(remaining[0].id);
      } else {
        setActiveThreadId('');
      }
    }

    await deleteDoubtSession(threadIdToDelete);
  };

  // Handle New Thread Creation
  const handleNewThread = () => runTurn(async () => {
    const { success, session } = await createDoubtSession('New Doubt Session');
    if (!success || !session) return;

    const newThread = {
      id: session.id,
      title: session.title,
      subject: '',
      dateCategory: 'Today',
      messages: [],
      messagesLoaded: true,
      draftText: '',
      draftSubject: '',
      attachedFile: null,
    };

    // Save current active draft first
    setThreads((prev) => [
      newThread,
      ...prev.map((t) => {
        if (t.id === activeThreadId) {
          return {
            ...t,
            draftText: query,
            draftSubject: subject,
            draftPreference: preference,
            attachedFile: attachedFile,
          };
        }
        return t;
      }),
    ]);

    setActiveThreadId(session.id);
    setQuery('');
    setSubject('');
    setAttachedFile(null);
    setPreference('auto');
    setTimeout(() => inputRef.current?.focus(), 50);
  });

  // Prefill input box from Suggested Prompt Chips
  const handleSelectChip = (text) => {
    setQuery(text);
    inputRef.current?.focus();
  };

  async function runTurn(operation) {
    if (turnInFlight.current) return;
    turnInFlight.current = true;
    setPending(true);
    try {
      return await operation();
    } finally {
      turnInFlight.current = false;
      setPending(false);
    }
  }

  function updateThread(threadId, update) {
    setThreads((previous) => previous.map((thread) => thread.id === threadId ? update(thread) : thread));
  }

  function answerMessage(result, original) {
    if (result.success && result.aiMessage) return savedMessage({ ...result.aiMessage, sender: 'ai' });
    if (original.replyToId) return {
      ...original, isTyping: false, notice: result.notice || result.error || 'Could not regenerate this answer. Try again.',
    };
    return {
      ...original, isTyping: false, isError: !result.notice, notice: null,
      text: result.notice || result.error || 'Could not answer this question. Please try again.',
    };
  }

  const handleSubmitMessage = (text, file) => runTurn(async () => {
    if ((!text && !file) || (activeThread && !activeThread.messagesLoaded)) return;
    let threadId = activeThreadId;
    const userText = text || `Uploaded file: ${file.name}`;
    if (!threadId) {
      let created;
      try { created = await createDoubtSession(userText.length > 32 ? userText.slice(0, 32) + '…' : userText); }
      catch { return; }
      if (!created.success || !created.session) return;
      threadId = created.session.id;
      setThreads((previous) => [{ id: threadId, title: created.session.title, dateCategory: 'Today',
        messages: [], messagesLoaded: true, attachedFile: file, draftPreference: preference }, ...previous]);
      setActiveThreadId(threadId);
    }

    const documentIds = file?.id ? [file.id] : null;
    const userMessage = { id: crypto.randomUUID(), role: 'user', text: userText, file, documentIds, preference };
    const placeholder = { id: crypto.randomUUID(), role: 'assistant', documentIds, isTyping: true };
    setQuery('');
    updateThread(threadId, (thread) => ({
      ...thread, messages: [...thread.messages, userMessage, placeholder], messagesLoaded: true,
    }));
    let result;
    try {
      result = await askDoubt(threadId, userText, documentIds ? { mode: 'selected', documentIds } : undefined, preference);
    } catch { result = { success: false }; }
    updateThread(threadId, (thread) => ({
      ...thread,
      messages: thread.messages.map((message) => {
        if (message.id === placeholder.id) return answerMessage(result, placeholder);
        if (message.id === userMessage.id && result.userMessage) return { ...message, id: result.userMessage.id };
        return message;
      }),
    }));
  });

  const handleRegenerateMessage = (msgIndex) => runTurn(async () => {
    const original = activeThread?.messages[msgIndex];
    const previous = activeThread?.messages[msgIndex - 1];
    if (!original || (!original.replyToId && previous?.role !== 'user')) return;
    const threadId = activeThreadId;
    const documentIds = original.documentIds ?? previous?.documentIds;
    function updateAnswer(update) {
      updateThread(threadId, (thread) => ({
        ...thread, messages: thread.messages.map((message) => message.id === original.id ? update(message) : message),
      }));
    }
    updateAnswer((message) => ({ ...message, isTyping: true }));
    let result;
    try {
      result = original.replyToId ? await regenerateDoubt(threadId, original.id)
        : await askDoubt(threadId, previous.text, documentIds ? { mode: 'selected', documentIds } : undefined,
          previous.preference ?? 'auto');
    } catch { result = { success: false }; }
    updateAnswer((message) => message.isTyping ? answerMessage(result, original) : message);
  });

  return (
    <div className="flex h-[calc(100vh-60px)] w-full border border-[#2A2D33] rounded-xl bg-[#1D1D22]/10 overflow-hidden">
      {/* 1. Left history sidebar collapsible */}
      <ThreadHistorySidebar
        threads={threads}
        activeThreadId={activeThreadId}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        onSelectThread={handleSelectThread}
        onDeleteThread={handleDeleteThread}
        onNewThread={handleNewThread}
        isLoadingThreads={isLoadingThreads}
      />

      {/* 2. Chat Conversation view & text input column */}
      <div className="flex-1 flex flex-col h-full relative">
        <ConversationColumn
          thread={activeThread}
          preference={preference}
          setPreference={setPreference}
          pending={pending}
          loading={isLoadingThreads || Boolean(activeThread && !activeThread.messagesLoaded)}
          query={query}
          setQuery={setQuery}
          subject={subject}
          setSubject={setSubject}
          attachedFile={attachedFile}
          setAttachedFile={setAttachedFile}
          onSubmitMessage={handleSubmitMessage}
          onRegenerateMessage={handleRegenerateMessage}
          onSelectChip={handleSelectChip}
          inputRef={inputRef}
        />
      </div>
    </div>
  );
}
