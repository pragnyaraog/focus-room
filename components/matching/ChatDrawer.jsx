"use client";

import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Loader2 } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import { createClient } from '@/lib/supabase/client';
import { getCurrentUser } from '@/lib/realtime/get-user';
import { sendMatchMessage, getMatchMessageHistory } from '@/app/actions/matching';

export default function ChatDrawer({ student, open, onClose }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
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

  // Load message history from match_messages / direct_messages table
  useEffect(() => {
    async function loadHistory() {
      if (!matchId || !open) return;
      setLoading(true);
      const user = await getCurrentUser();
      if (user?.id) setCurrentUserId(user.id);

      const res = await getMatchMessageHistory(matchId);
      if (res.success) {
        setMessages(res.messages || []);
      }
      setLoading(false);
    }

    loadHistory();
  }, [matchId, open]);

  // Realtime subscription for match_messages & direct_messages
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
              if (prev.some((m) => m.id === formatted.id || (m.text === formatted.text && m.isOwn))) {
                return prev.map((m) => (m.text === formatted.text && m.isOwn ? formatted : m));
              }
              return [...prev, formatted];
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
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
              if (prev.some((m) => m.id === formatted.id || (m.text === formatted.text && m.isOwn))) {
                return prev.map((m) => (m.text === formatted.text && m.isOwn ? formatted : m));
              }
              return [...prev, formatted];
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [matchId, open, currentUserId, student]);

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
    if (!trimmed || !matchId) return;

    const tempId = `temp-${Date.now()}`;
    const tempMessage = {
      id: tempId,
      senderId: currentUserId,
      sender: 'You',
      initials: 'YO',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isOwn: true,
    };

    setMessages((prev) => [...prev, tempMessage]);
    setInputText('');

    const res = await sendMatchMessage(matchId, trimmed);
    if (!res.success) {
      console.error('[ChatDrawer] Send error:', res.error);
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <div
        className={`absolute inset-y-0 right-0 w-full sm:max-w-md bg-[#1D1D22] border-l border-[#2A2D33] shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b border-[#2A2D33] flex items-center justify-between bg-[#1D1D22]">
          <div className="flex items-center gap-3">
            <Avatar
              name={student.name}
              colorClass={student.avatarColor}
              online={student.online}
              size="md"
            />
            <div>
              <h3 className="text-sm font-bold text-[#FDFDFD]">{student.name}</h3>
              <p className="text-[10px] text-[#9E9B9A] font-semibold">
                {student.online ? 'Online' : 'Offline'} · Match Score {student.match}%
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-[#737171] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/40 transition outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
            aria-label="Close chat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0D0F12]/30">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-4 w-4 animate-spin text-[#737171]" />
            </div>
          )}

          {!loading && messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center py-12">
              <p className="text-xs text-[#737171]">No messages yet</p>
              <p className="text-[10px] text-[#737171] mt-1">Say hi to {student.name.split(' ')[0]} 👋</p>
            </div>
          )}

          {messages.map((msg, index) => {
            const showHeader = index === 0 || messages[index - 1].sender !== msg.sender;
            return (
              <div key={msg.id} className="flex gap-2.5 group">
                {/* Avatar column */}
                <div className="shrink-0 w-6 pt-0.5">
                  {showHeader ? (
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-[#FDFDFD] bg-gradient-to-br ${
                        msg.isOwn ? 'from-[#B36357] to-[#D98B7D]' : student.avatarColor
                      }`}
                    >
                      {msg.initials || 'U'}
                    </div>
                  ) : (
                    <div className="w-6" />
                  )}
                </div>

                {/* Message Body */}
                <div className="flex-1 min-w-0">
                  {showHeader && (
                    <div className="flex items-baseline gap-2 mb-0.5">
                      <span className="text-[11px] font-bold text-[#9E9B9A]">
                        {msg.isOwn ? 'You' : msg.sender}
                      </span>
                      <span className="text-[9px] text-[#737171] font-mono">
                        {msg.timestamp}
                      </span>
                    </div>
                  )}

                  <div
                    className={`text-xs text-[#FDFDFD] leading-relaxed break-words py-1.5 px-3 rounded-lg font-medium ${
                      msg.isOwn
                        ? 'border-l-2 border-[#B36357]/60 pl-2.5 bg-[#B36357]/[0.05] rounded-tl-none'
                        : 'bg-[#1D1D22] border border-[#2A2D33] rounded-tl-none'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messageEndRef} />
        </div>

        {/* Bottom Input Area */}
        <form onSubmit={handleSend} className="p-4 border-t border-[#2A2D33] bg-[#1D1D22]">
          <div className="relative flex items-center">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${student.name.split(' ')[0]}...`}
              className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-xl pl-4 pr-12 py-3 text-xs text-[#FDFDFD] placeholder:text-[#737171] outline-none focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150 font-semibold"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-[#B36357] hover:bg-[#C96C5E] disabled:bg-transparent disabled:text-[#737171] disabled:hover:bg-transparent text-[#0D0F12] transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
