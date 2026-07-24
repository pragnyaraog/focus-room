'use client';
import React from 'react';
import { MessageSquare, ChevronRight, ChevronLeft } from 'lucide-react';
import ChatMessageList from './ChatMessageList';
import ChatInput from './ChatInput';
import { useRoomMessages } from '@/lib/hooks/use-room-messages';

export default function ChatPanel({
  roomId,
  collapsed,
  onCollapseToggle,
  nested = false,
  messages: externalMessages = null,
  onSendMessage = null,
}) {
  const {
    messages: hookMessages,
    loading,
    error,
    send: hookSend,
  } = useRoomMessages(roomId);

  // Allow callers to inject messages/send externally (e.g. the dashboard page),
  // otherwise fall back to the live realtime hook
  const messages = externalMessages !== null ? externalMessages : hookMessages;
  const send = onSendMessage !== null ? onSendMessage : hookSend;

  if (nested) {
    return (
      <div className="flex flex-col h-full bg-transparent overflow-hidden">
        {/* Message list */}
        <ChatMessageList messages={messages} loading={loading} error={error} />

        {/* Input */}
        <ChatInput onSend={send} />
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
      <ChatMessageList messages={messages} loading={loading} error={error} />

      {/* Input */}
      <ChatInput onSend={send} />
    </div>
  );
}
