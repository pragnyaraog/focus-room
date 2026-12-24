"use client";

import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Loader2 } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import { createClient } from '@/lib/supabase/client';
import { getCurrentUser } from '@/lib/realtime/get-user';
import { sendMatchMessage, getMatchMessageHistory, markMatchMessagesAsRead } from '@/app/actions/matching';

export default function ChatDrawer({ student, open, onClose, onMessageSent, onRespond }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chatError, setChatError] = useState('');
  const [inputText, setInputText] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);

  const [isRendered, setIsRendered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const messageEndRef = useRef(null);

  const matchId = student?.matchId || student?.id;

  // Handle slide translation transition
  useEffect(() => {
    if (open) {
      setIsRendered(true);
      const timer = setTimeout(() => setIsVisible(true), 10);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => setIsRendered(false), 300);
      return () => clearTimeout(timer);
    }
  }, [open]);

  // Load message history from match_messages table
  useEffect(() => {
    let active = true;
    async function loadHistory() {
      if (!matchId || !open) return;
      setLoading(true);
      setMessages([]);
      setChatError('');
      const user = await getCurrentUser();
      if (!active) return;
      if (user?.id) setCurrentUserId(user.id);

      const res = await getMatchMessageHistory(matchId);
      if (!active) return;
      if (res.success) {
        setMessages(res.messages || []);
      } else {
        setChatError('Could not load this conversation.');
      }
      setLoading(false);

      // Mark all messages from partner as read — clears the badge immediately
      await markMatchMessagesAsRead(matchId);
      if (onMessageSent) onMessageSent(student); // trigger list re-sort/badge refresh
    }

    loadHistory();
    return () => { active = false; };
  }, [matchId, open]);

  // Realtime subscription for match_messages
  useEffect(() => {
    if (!matchId || !open) return;
    const supabase = createClient();

    const channelName = `realtime-match-chat-${matchId}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'match_messages',
          filter: `match_id=eq.${matchId}`,
        },
        (payload) => {
          if (payload?.new) {
            const newMsg = payload.new;
            const formatted = {
              id: newMsg.id,
              senderId: newMsg.sender_id,
              sender: newMsg.sender_id === currentUserId ? 'You' : (student?.name || 'Partner'),
              initials: newMsg.sender_id === currentUserId ? 'YO' : (student?.name ? student.name.slice(0, 2).toUpperCase() : 'PA'),
              text: newMsg.content || newMsg.message || '',
              timestamp: new Date(newMsg.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              isOwn: newMsg.sender_id === currentUserId,
              created_at: newMsg.created_at,
            };
            setMessages((prev) => {
              if (prev.some((m) => m.id === formatted.id)) return prev;
              return [...prev, formatted];
            });
            if (onMessageSent) onMessageSent(student);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [matchId, open, currentUserId, student, onMessageSent]);

  // Scroll to bottom when messages or visibility update
  useEffect(() => {
    if (isVisible) {
      messageEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isVisible]);

  if (!isRendered || !student) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !matchId || student.status !== 'accepted') return;

    setChatError('');
    const res = await sendMatchMessage(matchId, trimmed);
    if (!res.success) {
      setChatError(res.error);
      return;
    }
    const saved = res.message;
    setMessages((previous) => previous.some((message) => message.id === saved.id) ? previous : [
      ...previous,
      { id: saved.id, senderId: saved.sender_id, initials: 'YO', text: saved.content, isOwn: true,
        timestamp: new Date(saved.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
    ]);
    setInputText('');
    if (onMessageSent) onMessageSent(student);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {student.canRespond && (
        <div className="fixed right-6 top-20 z-[60] flex gap-3 rounded bg-[#1D1D22] p-3 text-white">
          <button type="button" onClick={() => onRespond(student, true)}>Accept invitation</button>
          <button type="button" onClick={() => onRespond(student, false)}>Decline invitation</button>
        </div>
      )}
      {chatError && <div role="alert" className="fixed bottom-24 right-6 z-[60] rounded bg-red-950 p-3 text-white">{chatError}</div>}
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/60 transition-opacity duration-300 ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
      />

      {/* Drawer */}
      <aside
        className={`fixed inset-y-0 right-0 max-w-full flex w-full sm:w-96 bg-[#1D1D22] border-l border-[#2A2D33] shadow-2xl transition-transform duration-300 ease-in-out ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex flex-col w-full h-full">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#2A2D33] bg-[#1D1D22]/80 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <Avatar
                name={student.name}
                colorClass={student.avatarColor}
                online={student.online}
                size="sm"
              />
              <div>
                <h3 className="text-sm font-bold text-[#FDFDFD]">{student.name}</h3>
                <p className="text-[10px] text-[#9E9B9A]">
                  {student.online ? 'Online now' : 'Offline'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-[#9E9B9A] hover:text-[#FDFDFD] rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {loading ? (
              <div className="flex items-center justify-center h-full text-[#9E9B9A]">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#9E9B9A]">
                No messages yet. Say hi to start studying together!
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.isOwn ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                      m.isOwn
                        ? 'bg-[#B36357] text-white rounded-br-none'
                        : 'bg-[#2A2D33] text-[#FDFDFD] rounded-bl-none'
                    }`}
                  >
                    <p>{m.text}</p>
                    <span
                      className={`block text-[9px] mt-1 text-right ${
                        m.isOwn ? 'text-white/70' : 'text-[#9E9B9A]'
                      }`}
                    >
                      {m.timestamp}
                    </span>
                  </div>
                </div>
              ))
            )}
            <div ref={messageEndRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleSend} className="p-3 border-t border-[#2A2D33] bg-[#0D0F12]">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Write a message..."
                className="flex-1 bg-[#1D1D22] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] placeholder-[#9E9B9A] focus:outline-none focus:border-[#B36357]"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || student.status !== 'accepted'}
                className="p-2 bg-[#B36357] hover:bg-[#C96C5E] disabled:opacity-40 text-white rounded-lg transition shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </aside>
    </div>
  );
}
