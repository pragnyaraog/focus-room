'use client';

import React, { useState } from 'react';
import { 
  HelpCircle, MessageSquare, Send, Sparkles, FileText, Upload, 
  Trash2, Plus, Bookmark, CheckCircle2, ChevronRight, AlertCircle 
} from 'lucide-react';
import PageHeader from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const initialThreads = [
  { id: 'thread-1', title: 'Thermodynamics Ch 4 Quiz', subject: 'Physics', date: '10m ago' },
  { id: 'thread-2', title: 'SN2 Backside Attack Solvent', subject: 'Chemistry', date: '3h ago' },
  { id: 'thread-3', title: 'Eigenvalues Computation', subject: 'Mathematics', date: 'Yesterday' },
];

const initialDocs = [
  { id: 'doc-1', name: 'Rotational_Dynamics_CheatSheet.pdf', size: '1.2 MB', pages: 3, uploaded: '12m ago' },
  { id: 'doc-2', name: 'Organic_Chem_Reaction_Mechanisms.pdf', size: '4.8 MB', pages: 18, uploaded: '1h ago' },
  { id: 'doc-3', name: 'Integration_By_Parts_Worksheet.pdf', size: '640 KB', pages: 2, uploaded: '2d ago' },
];

const mockRagAnswers = {
  "SN1 vs SN2 solvent": {
    text: "SN2 reactions are highly favored by polar aprotic solvents (like DMSO or DMF) because they do not solvate the nucleophile anion, leaving it free to perform a backside attack. Conversely, SN1 reactions are favored by polar protic solvents (like H2O or methanol) because they stabilize the carbocation intermediate via hydrogen bonding.",
    citation: "Organic_Chem_Reaction_Mechanisms.pdf, Page 7",
    quotes: "Aprotic solvents do not form hydrogen bonds with nucleophiles. In polar protic solvents, nucleophile anions are heavily solvated, lowering their ground-state energy and increasing activation energy."
  },
  "default": {
    text: "According to your uploaded notes in 'Rotational_Dynamics_CheatSheet.pdf', the moment of inertia for a solid cylinder of mass M and radius R about its central longitudinal axis is calculated as I = 1/2 * M * R^2. For a thin-walled hollow cylinder, it is I = M * R^2.",
    citation: "Rotational_Dynamics_CheatSheet.pdf, Page 2",
    quotes: "Moment of Inertia values: Solid cylinder I = 0.5MR^2. Hollow cylinder I = MR^2."
  }
};

export default function DoubtSolverPage() {
  const [threads, setThreads] = useState(initialThreads);
  const [activeThreadId, setActiveThreadId] = useState('thread-1');
  const [query, setQuery] = useState('');
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'assistant',
      text: "I've loaded and analyzed your notes in the right-hand panel. Ask me specific questions about formulas, concepts, or problem steps, and I'll cite the relevant sections.",
      citation: null,
      quotes: null
    }
  ]);
  const [docs, setDocs] = useState(initialDocs);
  const [loading, setLoading] = useState(false);

  const handleSendQuery = (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    const userQuery = query;
    setChatMessages(prev => [...prev, { role: 'user', text: userQuery }]);
    setQuery('');
    setLoading(true);

    setTimeout(() => {
      let matched = mockRagAnswers.default;
      if (userQuery.toLowerCase().includes('solvent') || userQuery.toLowerCase().includes('sn1') || userQuery.toLowerCase().includes('sn2')) {
        matched = mockRagAnswers["SN1 vs SN2 solvent"];
      }

      setChatMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: matched.text,
          citation: matched.citation,
          quotes: matched.quotes
        }
      ]);
      setLoading(false);
    }, 1200);
  };

  const handleUploadDoc = () => {
    const newDoc = {
      id: 'doc-' + Date.now(),
      name: 'New_Study_Material_' + (docs.length + 1) + '.pdf',
      size: '1.5 MB',
      pages: 4,
      uploaded: 'Just now'
    };
    setDocs(prev => [newDoc, ...prev]);
  };

  const handleDeleteDoc = (id, e) => {
    e.stopPropagation();
    setDocs(prev => prev.filter(d => d.id !== id));
  };

  const handleNewChat = () => {
    setChatMessages([
      {
        role: 'assistant',
        text: "New session started. Upload files in the right panel and ask questions to get context-grounded AI resolutions.",
        citation: null
      }
    ]);
    const newThread = {
      id: 'thread-' + Date.now(),
      title: 'New Doubt Session',
      subject: 'General',
      date: 'Just now'
    };
    setThreads(prev => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
  };

  return (
    <div className="bg-[#0B0F19] blueprint-grid min-h-full text-[#F8FAFC]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        
        {/* Header */}
        <PageHeader
          title="AI Doubt Solver"
          subtitle="Ground your questions in uploaded study materials to avoid AI hallucinations."
          breadcrumbs={['Home', 'Doubt Solver']}
          action={
            <Button onClick={handleNewChat} variant="outline" className="gap-2">
              <Plus className="w-4 h-4" /> New Chat
            </Button>
          }
        />

        {/* 3-Panel Layout (Left Sidebar, Chat Center, Right panel) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch min-h-[500px]">
          
          {/* LEFT PANEL: 3 cols - Conversation History */}
          <div className="lg:col-span-3 bg-[#121826] border border-white/[0.06] rounded-xl flex flex-col h-full min-h-[400px]">
            <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between shrink-0">
              <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">Previous Chats</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-none">
              {threads.map(t => (
                <div
                  key={t.id}
                  onClick={() => setActiveThreadId(t.id)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg transition-colors cursor-pointer text-xs border
                    ${activeThreadId === t.id 
                      ? 'bg-[#D98372]/5 border-[#D98372]/20 text-[#F8FAFC]' 
                      : 'border-transparent text-[#94A3B8] hover:bg-white/[0.02] hover:text-[#F8FAFC]'}`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0 text-[#64748B]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{t.title}</p>
                    <p className="text-[9px] text-[#64748B] mt-0.5">{t.subject} · {t.date}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CENTER PANEL: 6 cols - Active Chat */}
          <div className="lg:col-span-6 bg-[#121826] border border-white/[0.06] rounded-xl flex flex-col h-full min-h-[400px]">
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#D98372]" />
                <span className="text-xs font-semibold">AI RAG Agent</span>
              </div>
              <Badge variant="accentLight" className="text-[8px]">Ready</Badge>
            </div>

            {/* Conversation Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-none">
              {chatMessages.map((msg, i) => (
                <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div 
                    className={`p-3.5 rounded-xl text-xs leading-relaxed max-w-[90%]
                      ${msg.role === 'user'
                        ? 'bg-[#D98372]/15 border border-[#D98372]/30 text-white rounded-tr-none'
                        : 'bg-[#181F32] border border-white/[0.05] text-[#F8FAFC] rounded-tl-none'
                      }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1.5 text-[9px] text-[#94A3B8]">
                      {msg.role === 'assistant' ? (
                        <>
                          <Sparkles className="w-3 h-3 text-[#D98372]" />
                          <span className="font-semibold">AI Tutor</span>
                        </>
                      ) : (
                        <span>You</span>
                      )}
                    </div>
                    
                    <p className="font-light">{msg.text}</p>
                    
                    {msg.citation && (
                      <div className="mt-3 pt-2.5 border-t border-white/[0.04] space-y-2">
                        <div className="flex items-center gap-1 text-[9px] text-[#D98372] font-semibold">
                          <Bookmark className="w-3 h-3" />
                          <span>Cited Source: {msg.citation}</span>
                        </div>
                        {msg.quotes && (
                          <blockquote className="border-l-2 border-white/[0.1] pl-2 text-[10px] text-[#94A3B8] italic">
                            "{msg.quotes}"
                          </blockquote>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex gap-2 justify-start">
                  <div className="bg-[#181F32] border border-white/[0.05] p-3.5 rounded-xl rounded-tl-none text-xs text-[#94A3B8] flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#D98372] animate-spin" />
                    <span>Analyzing RAG vector embeddings...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Suggested Prompts */}
            <div className="px-3 py-2 border-t border-white/[0.04] bg-[#181F32]/10 shrink-0">
              <div className="flex flex-wrap gap-1.5">
                <button 
                  onClick={() => setQuery("Tell me about polar aprotic solvent in SN2 vs SN1")}
                  className="text-[9px] text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.06] hover:border-white/[0.12] bg-[#0B0F19] px-2 py-1 rounded-md transition-colors"
                >
                  "SN1 vs SN2 solvent effect"
                </button>
                <button 
                  onClick={() => setQuery("What is the moment of inertia for cylinder formula?")}
                  className="text-[9px] text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.06] hover:border-white/[0.12] bg-[#0B0F19] px-2 py-1 rounded-md transition-colors"
                >
                  "Solid cylinder moment of inertia"
                </button>
              </div>
            </div>

            {/* Input form */}
            <form onSubmit={handleSendQuery} className="p-3 border-t border-white/[0.04] bg-[#121826] shrink-0">
              <div className="flex items-center gap-2 px-3 py-2 bg-[#0B0F19] border border-white/[0.06] rounded-xl focus-within:border-[#D98372]/30 transition-colors">
                <input
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Ask a question about the uploaded documents..."
                  className="flex-1 bg-transparent text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none w-full"
                />
                <button 
                  type="submit" 
                  disabled={!query.trim() || loading}
                  className={`p-1.5 rounded-lg transition-colors ${
                    query.trim() && !loading ? 'text-[#D98372] hover:bg-white/[0.04]' : 'text-[#64748B]'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>

          {/* RIGHT PANEL: 3 cols - Uploaded Documents */}
          <div className="lg:col-span-3 bg-[#121826] border border-white/[0.06] rounded-xl flex flex-col h-full min-h-[400px]">
            <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between shrink-0">
              <span className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">Source Documents</span>
              <button 
                onClick={handleUploadDoc}
                className="text-[10px] text-[#D98372] hover:text-[#c87565] flex items-center gap-1 font-semibold transition-colors"
              >
                <Upload className="w-3 h-3" /> Upload
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2 scrollbar-none">
              {docs.map(d => (
                <div
                  key={d.id}
                  className="p-3 bg-[#181F32] border border-white/[0.06] rounded-lg flex items-start gap-2.5 relative group hover:border-white/[0.12] transition-colors"
                >
                  <FileText className="w-4.5 h-4.5 text-[#D98372] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 pr-4">
                    <p className="text-[11px] font-semibold text-[#F8FAFC] truncate" title={d.name}>{d.name}</p>
                    <p className="text-[9px] text-[#94A3B8] mt-0.5">{d.size} · {d.pages} pages · {d.uploaded}</p>
                  </div>
                  
                  {/* Delete Doc button */}
                  <button
                    onClick={(e) => handleDeleteDoc(d.id, e)}
                    className="absolute top-3 right-3 p-1 rounded hover:bg-white/[0.04] text-[#64748B] hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                    title="Delete source"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            
            {/* Context status indicator */}
            <div className="p-3 bg-[#181F32]/30 border-t border-white/[0.04] flex gap-2 shrink-0">
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-semibold text-[#F8FAFC]">AI Knowledge Grounded</p>
                <p className="text-[9px] text-[#94A3B8] mt-0.5">{docs.length} reference documents are currently indexed.</p>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
