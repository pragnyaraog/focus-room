'use client';
import React, { useState } from 'react';
import { MessageSquare, ChevronRight, ChevronLeft } from 'lucide-react';
import ChatMessageList from './ChatMessageList';
import ChatInput from './ChatInput';
import { useAuth } from '@/context/AuthContext';

const INITIAL_MESSAGES = [
  { id: 1, senderId: 'ps', sender: 'Priya Sharma', initials: 'PS', text: "Can someone explain the difference between SN1 and SN2 mechanisms?", timestamp: '14:02', isOwn: false },
  { id: 2, senderId: 'rd', sender: 'Rohan Desai', initials: 'RD', text: "SN1 is unimolecular — rate depends only on substrate. SN2 is bimolecular, backside attack, rate depends on both.", timestamp: '14:03', isOwn: false },
  { id: 3, senderId: 'rd', sender: 'Rohan Desai', initials: 'RD', text: "Tertiary carbocations favor SN1. Primary favor SN2.", timestamp: '14:03', isOwn: false },
  { id: 4, senderId: 'self', sender: '', initials: '', text: "Right. And the solvent matters a lot — polar protic stabilizes the carbocation intermediate in SN1.", timestamp: '14:04', isOwn: true },
  { id: 5, senderId: 'ai', sender: 'Ananya Iyer', initials: 'AI', text: "So for the exam, secondary substrates can go either way depending on conditions?", timestamp: '14:05', isOwn: false },
  { id: 6, senderId: 'self', sender: '', initials: '', text: "Exactly. Look at the nucleophile strength and solvent together.", timestamp: '14:06', isOwn: true },
  { id: 7, senderId: 'ps', sender: 'Priya Sharma', initials: 'PS', text: "This makes sense now. Should we go through the benzene ring reactions next?", timestamp: '14:08', isOwn: false },
  { id: 8, senderId: 'rd', sender: 'Rohan Desai', initials: 'RD', text: "Yes, electrophilic aromatic substitution. I've got the mechanism steps noted.", timestamp: '14:09', isOwn: false },
  { id: 9, senderId: 'self', sender: '', initials: '', text: "Let's start with the activating vs deactivating groups. That's usually the tricky part.", timestamp: '14:10', isOwn: true },
];

export default function ChatPanel({ collapsed, onCollapseToggle, nested = false }) {
  const { profile } = useAuth();
  const userName = profile?.full_name || 'You';
  const userInitials = profile?.full_name 
    ? profile.full_name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : 'Y';

  const processedMessages = INITIAL_MESSAGES.map(m => 
    m.isOwn ? { ...m, sender: userName, initials: userInitials } : m
  );

  const [messages, setMessages] = useState(processedMessages);

  const handleSend = (text) => {
    const newMsg = {
      id: Date.now(),
      senderId: 'self',
      sender: userName,
      initials: userInitials,
      text,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
      isOwn: true,
    };
    setMessages(prev => [...prev, newMsg]);
  };

  if (nested) {
    return (
      <div className="flex flex-col h-full bg-transparent overflow-hidden">
        {/* Message list */}
        <ChatMessageList messages={messages} />

        {/* Input */}
        <ChatInput onSend={handleSend} />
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
          {messages.length}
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
      <ChatInput onSend={handleSend} />
    </div>
  );
}

