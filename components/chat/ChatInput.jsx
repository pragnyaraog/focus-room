'use client';
import React, { useState } from 'react';
import { Send, Paperclip, Smile } from 'lucide-react';

export default function ChatInput({ onSend }) {
  const [value, setValue] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();

    const trimmed = value.trim();
    if (!trimmed) return;

    console.log("ChatInput:", trimmed);

    onSend?.(trimmed);

    setValue("");
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      handleSubmit(e);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="shrink-0 px-3 py-3 border-t border-[#2A2D33] bg-[#1D1D22]"
    >
      <div className="flex items-center gap-1.5 px-2 py-1.5 bg-[#0D0F12] border border-[#2A2D33] rounded-[10px] focus-within:border-[#B36357]/40 transition-colors duration-150">
        {/* Left icons */}
        <button
          type="button"
          className="p-1 text-[#737171] hover:text-[#9E9B9A] transition-colors"
          title="Attach file"
        >
          <Paperclip className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className="p-1 text-[#737171] hover:text-[#9E9B9A] transition-colors"
          title="Emoji"
        >
          <Smile className="w-3.5 h-3.5" />
        </button>

        {/* Input */}
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Send a message..."
          className="flex-1 bg-transparent text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none px-1"
        />

        {/* Send button */}
        <button
          type="submit"
          disabled={!value.trim()}
          className={`p-1.5 rounded-lg transition-all duration-150 ${value.trim()
              ? 'bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12]'
              : 'bg-[#2A2D33] text-[#737171] cursor-not-allowed'
            }`}
        >
          <Send className="w-3 h-3" />
        </button>
      </div>
    </form>
  );
}
