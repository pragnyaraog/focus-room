'use client';

import React, { useState } from 'react';
import { Sparkles, Send, FileText, Bookmark, BookOpen, AlertCircle } from 'lucide-react';

export default function AiAssistantPanel() {
  const [query, setQuery] = useState('');
  const [conversation, setConversation] = useState([
    {
      role: 'assistant',
      text: "Ask a question about the materials selected for this room."
    }
  ]);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    const userText = query;
    setConversation(prev => [...prev, { role: 'user', text: userText }]);
    setQuery('');
    setLoading(true);

    setTimeout(() => {
      setConversation(prev => [
        ...prev, 
        { role: 'assistant', text: "I can't verify an answer from the room's selected materials in this panel. Use the grounded doubt solver to retrieve and cite an answer." }
      ]);
      setLoading(false);
    }, 1000);
  };

  return (
    <div className="flex flex-col h-full bg-[#121826] text-[#F8FAFC]">
      {/* Thread list / suggested questions */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 scrollbar-none">
        
        {/* Messages */}
        {conversation.map((msg, i) => (
          <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div 
              className={`p-3 rounded-xl text-xs leading-relaxed max-w-[90%]
                ${msg.role === 'user'
                  ? 'bg-[#D98372]/15 border border-[#D98372]/30 text-white rounded-tr-none'
                  : 'bg-[#181F32] border border-white/[0.05] text-[#F8FAFC] rounded-tl-none'
                }`}
            >
              <div className="flex items-center gap-1.5 mb-1 text-[10px] text-[#94A3B8]">
                {msg.role === 'assistant' ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#D98372]" />
                    <span>AI Coach</span>
                  </>
                ) : (
                  <span>You</span>
                )}
              </div>
              <p>{msg.text}</p>
              {msg.source && (
                <div className="mt-2 pt-2 border-t border-white/[0.04] flex items-center gap-1 text-[9px] text-[#94A3B8]">
                  <FileText className="w-3 h-3" />
                  <span>Source: {msg.source}</span>
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-2 justify-start">
            <div className="bg-[#181F32] border border-white/[0.05] p-3 rounded-xl rounded-tl-none text-xs text-[#94A3B8] flex items-center gap-2">
              <Sparkles className="w-3 h-3 text-[#D98372] animate-spin" />
              <span>Analyzing RAG sources...</span>
            </div>
          </div>
        )}
      </div>

      {/* Suggested prompts shortcut */}
      <div className="px-3 py-2 border-t border-white/[0.04] bg-[#181F32]/20 shrink-0">
        <p className="text-[9px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">Suggested Questions</p>
        <div className="flex flex-wrap gap-1.5">
          <button 
            onClick={() => setQuery("Summarize the key idea from the selected material")}
            className="text-[9px] text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.06] hover:border-white/[0.12] bg-[#121826] px-2 py-1 rounded transition-colors"
          >
            "Summarize a key idea"
          </button>
          <button 
            onClick={() => setQuery("What should I review from the selected material?")}
            className="text-[9px] text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.06] hover:border-white/[0.12] bg-[#121826] px-2 py-1 rounded transition-colors"
          >
            "What should I review?"
          </button>
        </div>
      </div>

      {/* Query input Form */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-white/[0.04] bg-[#121826] shrink-0">
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0B0F19] border border-white/[0.06] rounded-lg focus-within:border-[#D98372]/30 transition-colors">
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Ask AI tutor about these notes..."
            className="flex-1 bg-transparent text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none"
          />
          <button 
            type="submit" 
            disabled={!query.trim() || loading}
            className={`p-1.5 rounded-md transition-colors ${
              query.trim() && !loading ? 'text-[#D98372] hover:bg-white/[0.04]' : 'text-[#64748B]'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
