'use client';
import React from 'react';
import { MessageSquare, ChevronRight, ChevronLeft } from 'lucide-react';
import ChatMessageList from './ChatMessageList';
import ChatInput from './ChatInput';
import { useRoomMessages } from "@/lib/hooks/use-room-messages";

export default function ChatPanel({
  roomId,
  collapsed,
  onCollapseToggle,
  nested = false
}) {
import { useAuth } from '@/context/AuthContext';

export default function ChatPanel({ collapsed, onCollapseToggle, nested = false, messages: externalMessages = null, onSendMessage = null }) {
  const { profile } = useAuth();
  const userName = profile?.full_name || 'You';
  const userInitials = profile?.full_name 
    ? profile.full_name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : 'Y';

  const [internalMessages, setInternalMessages] = useState([]);
  const messages = externalMessages !== null ? externalMessages : internalMessages;

  const handleSend = (text) => {
    if (onSendMessage) {
      onSendMessage(text);
      return;
    }
    const newMsg = {
      id: Date.now(),
      senderId: 'self',
      sender: userName,
      initials: userInitials,
      text,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
      isOwn: true,
    };
    setInternalMessages(prev => [...prev, newMsg]);
  };

  console.log("🔥 CHAT PANEL RENDERED");
  console.log("🔥 ROOM ID RECEIVED:", roomId);
  const {
    messages,
    loading,
    error,
    send
  } = useRoomMessages(roomId);
  console.log("ROOM ID =", roomId);
  if (nested) {
    return (
      <div className="flex flex-col h-full bg-transparent overflow-hidden">
        {/* Message list */}
        <ChatMessageList messages={messages} />

        {/* Input */}
        <ChatInput
          onSend={(text) => {
            console.log("ChatPanel send:", text);
            send(text);
          }}
        />
      </div>
    );
  }

  if (collapsed) {
    return (
      <div className="w-12 shrink-0 h-full flex flex-col items-center bg-[#121826] border-l border-white/[0.06] py-3 gap-3">
        <button
          onClick={onCollapseToggle}
          className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04] transition-colors"
          title="Expand chat"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-white/[0.06]" />
        <MessageSquare className="w-4 h-4 text-[#94A3B8]" />
        <div className="flex items-center justify-center w-5 h-5 rounded-full bg-[#D98372] text-white text-[8px] font-bold">
          {messages ? messages.length : 0}
        </div>
      </div>
    );
  }

  return (
    <div className="w-[360px] shrink-0 flex flex-col h-full bg-[#121826] border-l border-white/[0.06]">
      {/* Panel header */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-white/[0.04]">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-3.5 h-3.5 text-[#D98372]" />
          <span className="text-xs font-semibold text-[#F8FAFC]">Chat</span>
        </div>
        <button
          onClick={onCollapseToggle}
          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04] transition-colors"
          title="Collapse chat"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Message list */}
      <ChatMessageList messages={messages} />

      {/* Input */}
      <ChatInput onSend={send} />
    </div>
  );
}
