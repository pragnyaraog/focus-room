"use client";

import React, { useRef, useEffect, useState } from 'react';
import MessageBubble from './MessageBubble';
import EmptyThreadState from './EmptyThreadState';
import DoubtSolverInput from './DoubtSolverInput';

export default function ConversationColumn({
  thread,
  preference,
  setPreference,
  pending,
  loading,
  query,
  setQuery,
  subject,
  setSubject,
  attachedFile,
  setAttachedFile,
  onSubmitMessage,
  onRegenerateMessage,
  onSelectChip,
  inputRef,
}) {
  const scrollContainerRef = useRef(null);
  const [userHasScrolledUp, setUserHasScrolledUp] = useState(false);

  const messages = thread?.messages || [];

  // Monitor scroll behavior to toggle auto-scroll override
  const handleScroll = () => {
    const node = scrollContainerRef.current;
    if (!node) return;

    // A threshold of 50px determines if user is "near bottom"
    const isNearBottom =
      node.scrollHeight - node.scrollTop - node.clientHeight < 50;
    setUserHasScrolledUp(!isNearBottom);
  };

  // Scroll to bottom on message updates if not scrolled up
  useEffect(() => {
    const node = scrollContainerRef.current;
    if (node && !userHasScrolledUp) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages, userHasScrolledUp]);

  // Force scroll to bottom on new user message send
  const handleSubmit = (text, file) => {
    setUserHasScrolledUp(false); // Reset scroll override
    onSubmitMessage(text, file);
    if (scrollContainerRef.current) {
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      }, 50);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 bg-transparent">
      {/* Scrollable Conversation Center */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto scrollbar-none"
      >
        <div className="max-w-[720px] mx-auto px-4 sm:px-8 py-8">
          {messages.length === 0 ? (
            <EmptyThreadState onSelectChip={onSelectChip} />
          ) : (
            <div className="space-y-8 pb-10">
              {messages.map((message, index) => (
                <MessageBubble
                  key={message.id || index}
                  message={message}
                  onRegenerate={pending || loading ? undefined : () => onRegenerateMessage(index)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom Input Bar */}
      <DoubtSolverInput
        preference={preference}
        setPreference={setPreference}
        pending={pending}
        loading={loading}
        roomScope={Boolean(thread?.roomId)}
        query={query}
        setQuery={setQuery}
        subject={subject}
        setSubject={setSubject}
        attachedFile={attachedFile}
        setAttachedFile={setAttachedFile}
        onSubmit={handleSubmit}
        textareaRef={inputRef}
      />
    </div>
  );
}
