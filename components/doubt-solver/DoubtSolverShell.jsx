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
} from '@/app/actions/doubt-solver';
import { uploadAndProcessDocument } from '@/app/actions/documents';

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
  const [subject, setSubject] = useState('General');
  const [attachedFile, setAttachedFile] = useState(null);
  const [rawFile, setRawFile] = useState(null);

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
          title: s.title || 'Untitled Session',
          subject: 'General',
          dateCategory: getDateCategory(s.created_at),
          messages: [],
          messagesLoaded: false,
          draftText: '',
          draftSubject: 'General',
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
        const mapped = messages.map((m) => ({
          id: m.id,
          role: m.sender === 'user' ? 'user' : 'assistant',
          text: m.content,
          citation: null,
          steps: [],
        }));
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id === activeThreadId) {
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
    if (nextThreadId === activeThreadId) return;

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === activeThreadId) {
          return {
            ...t,
            draftText: query,
            draftSubject: subject,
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
      setSubject(targetThread.draftSubject || 'General');
      setAttachedFile(targetThread.attachedFile || null);
    }
  }, [activeThreadId]);

  // Find currently active thread object
  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || null;
  }, [threads, activeThreadId]);

  // Handle Thread Deletion
  const handleDeleteThread = async (threadIdToDelete) => {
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
  const handleNewThread = async () => {
    const { success, session } = await createDoubtSession('New Doubt Session');
    if (!success || !session) return;

    const newThread = {
      id: session.id,
      title: session.title,
      subject: 'General',
      dateCategory: 'Today',
      messages: [],
      messagesLoaded: true,
      draftText: '',
      draftSubject: 'General',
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
            attachedFile: attachedFile,
          };
        }
        return t;
      }),
    ]);

    setActiveThreadId(session.id);
    setQuery('');
    setSubject('General');
    setAttachedFile(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  // Prefill input box from Suggested Prompt Chips
  const handleSelectChip = (text) => {
    setQuery(text);
    inputRef.current?.focus();
  };

  // Submit user message and trigger RAG pipeline
  const handleSubmitMessage = async (textToSend, fileToSend) => {
    if (!textToSend && !fileToSend) return;

    let currentSessionId = activeThreadId;

    // If no active session, create one
    if (!currentSessionId) {
      const { success, session } = await createDoubtSession(
        textToSend
          ? textToSend.length > 32
            ? textToSend.substring(0, 32) + '...'
            : textToSend
          : 'New Doubt Session'
      );
      if (!success || !session) return;

      currentSessionId = session.id;

      const newThread = {
        id: session.id,
        title: session.title,
        subject: 'General',
        dateCategory: 'Today',
        messages: [],
        messagesLoaded: true,
        draftText: '',
        draftSubject: 'General',
        attachedFile: null,
      };

      setThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(session.id);
    }

    const userText = textToSend || `Uploaded file: ${fileToSend.name}`;
    const userMsg = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      text: userText,
      file: fileToSend,
    };

    // Update active thread's title dynamically if it was a "New Doubt Session"
    const hasDefaultTitle = activeThread?.title === 'New Doubt Session';
    const cleanTitle = hasDefaultTitle
      ? textToSend
        ? textToSend.length > 32
          ? textToSend.substring(0, 32) + '...'
          : textToSend
        : activeThread?.title
      : activeThread?.title;

    // Clear active layout inputs
    setQuery('');
    setAttachedFile(null);

    // AI placeholder response object
    const aiPlaceholderId = `msg-ai-${Date.now()}`;
    const aiPlaceholder = {
      id: aiPlaceholderId,
      role: 'assistant',
      text: '',
      isTyping: true,
      isReading: false,
      isStreaming: false,
    };

    // Append User + AI placeholder messages to state
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === currentSessionId) {
          return {
            ...t,
            title: cleanTitle || t.title,
            messages: [...t.messages, userMsg, aiPlaceholder],
          };
        }
        return t;
      })
    );

    // Call askDoubt server action
    try {
      const { success, userMessage, aiMessage, citation, error } = await askDoubt(
        currentSessionId,
        userText,
        null
      );

      if (success && aiMessage) {
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id === currentSessionId) {
              return {
                ...t,
                messages: t.messages.map((m) => {
                  if (m.id === aiPlaceholderId) {
                    return {
                      ...m,
                      id: aiMessage.id,
                      text: aiMessage.content,
                      isTyping: false,
                      isReading: false,
                      isStreaming: false,
                      citation: citation || null,
                      steps: [],
                    };
                  }
                  // Also update the user message with the real DB id
                  if (m.id === userMsg.id && userMessage) {
                    return { ...m, id: userMessage.id };
                  }
                  return m;
                }),
              };
            }
            return t;
          })
        );
      } else {
        // Error state
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id === currentSessionId) {
              return {
                ...t,
                messages: t.messages.map((m) => {
                  if (m.id === aiPlaceholderId) {
                    return {
                      ...m,
                      isTyping: false,
                      isReading: false,
                      isError: true,
                    };
                  }
                  return m;
                }),
              };
            }
            return t;
          })
        );
      }
    } catch (err) {
      console.error('[handleSubmitMessage] askDoubt error:', err);
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id === currentSessionId) {
            return {
              ...t,
              messages: t.messages.map((m) => {
                if (m.id === aiPlaceholderId) {
                  return {
                    ...m,
                    isTyping: false,
                    isReading: false,
                    isError: true,
                  };
                }
                return m;
              }),
            };
          }
          return t;
        })
      );
    }
  };

  // Re-trigger/regenerate response
  const handleRegenerateMessage = async (msgIndex) => {
    const userMsg = activeThread?.messages[msgIndex - 1];
    const aiMsg = activeThread?.messages[msgIndex];
    if (!userMsg || !aiMsg) return;

    // Reset AI message in thread to typing status
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === activeThreadId) {
          const updatedMessages = [...t.messages];
          updatedMessages[msgIndex] = {
            ...aiMsg,
            text: '',
            isTyping: true,
            isStreaming: false,
            isError: false,
            citation: null,
            steps: [],
          };
          return { ...t, messages: updatedMessages };
        }
        return t;
      })
    );

    try {
      const { success, aiMessage, citation } = await askDoubt(
        activeThreadId,
        userMsg.text,
        null
      );

      if (success && aiMessage) {
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id === activeThreadId) {
              const updatedMessages = [...t.messages];
              updatedMessages[msgIndex] = {
                ...updatedMessages[msgIndex],
                id: aiMessage.id,
                text: aiMessage.content,
                isTyping: false,
                isStreaming: false,
                citation: citation || null,
                steps: [],
              };
              return { ...t, messages: updatedMessages };
            }
            return t;
          })
        );
      } else {
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id === activeThreadId) {
              const updatedMessages = [...t.messages];
              updatedMessages[msgIndex] = {
                ...updatedMessages[msgIndex],
                isTyping: false,
                isError: true,
              };
              return { ...t, messages: updatedMessages };
            }
            return t;
          })
        );
      }
    } catch (err) {
      console.error('[handleRegenerateMessage] error:', err);
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id === activeThreadId) {
            const updatedMessages = [...t.messages];
            updatedMessages[msgIndex] = {
              ...updatedMessages[msgIndex],
              isTyping: false,
              isError: true,
            };
            return { ...t, messages: updatedMessages };
          }
          return t;
        })
      );
    }
  };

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
