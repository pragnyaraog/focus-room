import React, { useEffect, useRef } from 'react';
import ChatMessage from './ChatMessage';

export default function ChatMessageList({ messages }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!messages || messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
        <p className="text-sm text-[#737171]">No messages yet</p>
        <p className="text-xs text-[#737171] mt-1">Say hi 👋</p>
      </div>
    );
  }

  // Group consecutive messages from same sender
  const grouped = messages.reduce((acc, msg, i) => {
    const prev = messages[i - 1];
    const prevSender = prev ? (prev.senderId || prev.sender_id || prev.user_id || prev.sender_full_name || prev.sender) : null;
    const currentSender = msg.senderId || msg.sender_id || msg.user_id || msg.sender_full_name || msg.sender;
    const isNewGroup = !prev || prevSender !== currentSender;
    acc.push({ ...msg, showHeader: isNewGroup });
    return acc;
  }, []);

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1 scrollbar-none">
      {grouped.map((msg, i) => (
        <div key={msg.id || i} className={msg.showHeader && i !== 0 ? 'mt-3' : ''}>
          <ChatMessage
            message={msg}
            isOwn={msg.isOwn}
            showHeader={msg.showHeader}
          />
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
