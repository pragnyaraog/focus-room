'use client';

import React, { useState } from 'react';
import { Sparkles, Send, FileText, Bookmark, BookOpen, AlertCircle } from 'lucide-react';

const mockAnswers = [
  {
    question: "What is the rate-determining step in SN1?",
    answer: "The rate-determining step in an SN1 reaction is the first step: the heterolytic dissociation of the leaving group to form a carbocation intermediate. This is slow and unimolecular, which is why the overall rate depends only on the substrate concentration.",
    source: "Reaction Mechanisms Overview, Page 4"
  },
  {
    question: "How does solvent affect SN2?",
    answer: "SN2 reactions are favored by polar aprotic solvents (like DMSO, acetone, or DMF). These solvents dissolve the cation of the nucleophile but do not form strong hydrogen bonds with the nucleophile anion, leaving the nucleophile highly reactive ('naked') for backside attack.",
    source: "Reaction Mechanisms Overview, Page 7"
  }
];

export default function AiAssistantPanel() {
  const [query, setQuery] = useState('');
  const [conversation, setConversation] = useState([
    {
      role: 'assistant',
      text: "I've indexed the 'Organic Chemistry — Reaction Mechanisms' notes. Ask me anything about carbocation stability, solvent effects, or nucleophile strength."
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
      // Find matching mock answer or default
      const matched = mockAnswers.find(a => 
        userText.toLowerCase().includes("sn1") || userText.toLowerCase().includes("sn2") || userText.toLowerCase().includes("solvent")
      ) || {
        answer: "I couldn't find a direct quote for that, but looking at carbocation stability, tertiary carbons are highly stable due to hyperconjugation and inductive effect, favoring SN1 pathway.",
        source: "General Chem Reference"
      };

      setConversation(prev => [
        ...prev, 
        { role: 'assistant', text: matched.answer, source: matched.source }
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
            onClick={() => setQuery("What is the rate-determining step in SN1?")}
            className="text-[9px] text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.06] hover:border-white/[0.12] bg-[#121826] px-2 py-1 rounded transition-colors"
          >
            "Explain SN1 rate step"
          </button>
          <button 
            onClick={() => setQuery("How does solvent affect SN2?")}
            className="text-[9px] text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.06] hover:border-white/[0.12] bg-[#121826] px-2 py-1 rounded transition-colors"
          >
            "DMSO solvent in SN2?"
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
