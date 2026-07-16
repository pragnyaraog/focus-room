'use client';

import React, { useState } from 'react';
import { 
  Folder, FileText, Search, Plus, Sparkles, BookOpen, 
  ChevronRight, ChevronDown, Download, Share, Lock,
  MoreVertical, FileType2, Tag
} from 'lucide-react';
import PageHeader from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const mockFolders = [
  {
    id: 'f1',
    name: 'Physics (JEE)',
    expanded: true,
    files: [
      { id: 'doc1', name: 'Rotational Dynamics Formulas', type: 'pdf', date: '2h ago' },
      { id: 'doc2', name: 'Kinematics Short Notes', type: 'doc', date: 'Yesterday' }
    ]
  },
  {
    id: 'f2',
    name: 'Chemistry Organic',
    expanded: false,
    files: [
      { id: 'doc3', name: 'SN1 vs SN2 Mechanisms', type: 'sheet', date: '3 days ago' },
      { id: 'doc4', name: 'Reagents Cheat Sheet', type: 'pdf', date: '1 week ago' }
    ]
  },
  {
    id: 'f3',
    name: 'Calculus',
    expanded: false,
    files: [
      { id: 'doc5', name: 'Integration Master List', type: 'doc', date: 'Last month' }
    ]
  }
];

const mockTags = ['Formulas', 'Cheat Sheet', 'Important', 'Exam Prep'];

const recentNotes = [
  { id: 'n1', title: 'Thermodynamics Laws', preview: 'The zeroth law of thermodynamics states that if two thermodynamic systems...', subject: 'Physics' },
  { id: 'n2', title: 'Derivation: Chain Rule', preview: 'Let f and g be differentiable functions. The derivative of f(g(x)) is...', subject: 'Math' },
  { id: 'n3', title: 'Carbonyl Compounds', preview: 'Aldehydes and ketones contain a carbonyl group. Nomenclature follows...', subject: 'Chemistry' },
];

export default function NotesHubPage() {
  const [activeTab, setActiveTab] = useState('recent');
  const [folders, setFolders] = useState(mockFolders);

  const toggleFolder = (id) => {
    setFolders(folders.map(f => f.id === id ? { ...f, expanded: !f.expanded } : f));
  };

  return (
    <div className="bg-[#0B0F19] blueprint-grid min-h-full text-[#F8FAFC]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        <PageHeader 
          title="Notes & Knowledge Hub" 
          subtitle="Organize, summarize, and query all your study materials."
          breadcrumbs={['Home', 'Notes']}
          action={
            <Button className="gap-2">
              <Plus className="w-4 h-4" /> New Note
            </Button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start h-[calc(100vh-140px)] min-h-[600px]">
          
          {/* Left Rail: Directory */}
          <div className="lg:col-span-3 bg-[#121826] border border-white/[0.06] rounded-xl h-full flex flex-col hidden lg:flex">
            <div className="p-4 border-b border-white/[0.06]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input 
                  type="text" 
                  placeholder="Search notes..." 
                  className="w-full bg-[#181F32] border border-white/[0.06] rounded-lg pl-9 pr-3 py-2 text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none focus:border-[#D98372]/50 transition-colors"
                />
              </div>
            </div>
            
            <div className="p-4 flex-1 overflow-y-auto space-y-6 custom-scrollbar">
              {/* Folders */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider">Notebooks</h3>
                  <button className="text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"><Plus className="w-3.5 h-3.5" /></button>
                </div>
                <div className="space-y-1">
                  {folders.map(folder => (
                    <div key={folder.id}>
                      <button 
                        onClick={() => toggleFolder(folder.id)}
                        className="w-full flex items-center justify-between p-1.5 rounded hover:bg-white/[0.04] transition-colors text-xs text-[#F8FAFC]"
                      >
                        <div className="flex items-center gap-2">
                          {folder.expanded ? <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />}
                          <Folder className="w-4 h-4 text-[#D98372]" />
                          <span className="truncate">{folder.name}</span>
                        </div>
                      </button>
                      {folder.expanded && (
                        <div className="ml-5 border-l border-white/[0.06] pl-2 mt-1 space-y-1">
                          {folder.files.map(file => (
                            <button key={file.id} className="w-full flex items-center gap-2 p-1.5 rounded hover:bg-white/[0.04] transition-colors text-[11px] text-[#94A3B8] hover:text-[#F8FAFC]">
                              <FileText className="w-3.5 h-3.5" />
                              <span className="truncate">{file.name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Tags */}
              <div>
                <h3 className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-3">Tags</h3>
                <div className="flex flex-wrap gap-1.5">
                  {mockTags.map(tag => (
                    <span key={tag} className="flex items-center gap-1 text-[10px] px-2 py-1 bg-white/[0.02] border border-white/[0.06] rounded-md text-[#94A3B8] hover:bg-white/[0.04] cursor-pointer transition-colors">
                      <Tag className="w-3 h-3" /> {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Main Area: Editor / Grid */}
          <div className="lg:col-span-6 bg-[#121826] border border-white/[0.06] rounded-xl h-full flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-4 text-xs font-medium">
                <button 
                  onClick={() => setActiveTab('recent')}
                  className={`pb-4 -mb-4 border-b-2 transition-colors ${activeTab === 'recent' ? 'border-[#D98372] text-[#F8FAFC]' : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'}`}
                >
                  Recent Notes
                </button>
                <button 
                  onClick={() => setActiveTab('pinned')}
                  className={`pb-4 -mb-4 border-b-2 transition-colors ${activeTab === 'pinned' ? 'border-[#D98372] text-[#F8FAFC]' : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'}`}
                >
                  Pinned
                </button>
                <button 
                  onClick={() => setActiveTab('shared')}
                  className={`pb-4 -mb-4 border-b-2 transition-colors ${activeTab === 'shared' ? 'border-[#D98372] text-[#F8FAFC]' : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'}`}
                >
                  Shared with me
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button className="p-1.5 rounded-md hover:bg-white/[0.06] text-[#94A3B8] hover:text-[#F8FAFC] transition-colors">
                  <FileType2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 p-6 overflow-y-auto space-y-6 custom-scrollbar">
              
              {/* Quick Upload Banner */}
              <div className="border border-dashed border-white/[0.12] rounded-xl p-8 flex flex-col items-center justify-center text-center bg-white/[0.01] hover:bg-white/[0.02] transition-colors cursor-pointer group">
                <div className="w-10 h-10 bg-[#D98372]/10 text-[#D98372] rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                  <Plus className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-semibold text-[#F8FAFC] mb-1">Create or Upload Note</h3>
                <p className="text-xs text-[#94A3B8]">Drag and drop PDFs, docs, or images here</p>
              </div>

              {/* Grid of Notes */}
              <div>
                <h3 className="text-xs font-semibold text-[#F8FAFC] mb-4 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#D98372]" /> Jump back in
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {recentNotes.map((note) => (
                    <div key={note.id} className="p-4 bg-[#181F32] border border-white/[0.06] hover:border-white/[0.12] rounded-xl cursor-pointer transition-colors group flex flex-col h-32">
                      <div className="flex justify-between items-start mb-2">
                        <Badge variant="accentLight" className="text-[9px] px-1.5 py-0.5">{note.subject}</Badge>
                        <button className="text-[#94A3B8] opacity-0 group-hover:opacity-100 transition-opacity hover:text-[#F8FAFC]">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                      <h4 className="text-xs font-semibold text-[#F8FAFC] mb-1.5 truncate group-hover:text-[#D98372] transition-colors">{note.title}</h4>
                      <p className="text-[10px] text-[#94A3B8] line-clamp-2 leading-relaxed flex-1">{note.preview}</p>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>

          {/* Right Rail: AI Intelligence Panel */}
          <div className="lg:col-span-3 bg-[#181F32] border border-white/[0.06] rounded-xl h-full flex flex-col hidden lg:flex">
            <div className="p-4 border-b border-white/[0.06] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D98372]" />
              <h3 className="text-xs font-semibold text-[#F8FAFC]">AI Summary</h3>
            </div>
            
            <div className="flex-1 p-5 space-y-6 overflow-y-auto custom-scrollbar">
              
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-1">
                  <FileText className="w-4 h-4 text-[#94A3B8]" />
                  <span className="text-xs font-medium text-[#F8FAFC] truncate">Rotational Dynamics Formulas.pdf</span>
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed bg-[#0B0F19] p-3 rounded-lg border border-white/[0.04]">
                  This document covers the core formulas for rotational motion, including torque, moment of inertia, and angular momentum. It highlights the analogies between linear and rotational kinematics.
                </p>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider">Key Concepts Extract</h4>
                <ul className="space-y-2">
                  {[
                    "τ = r × F (Torque definition)",
                    "L = Iω (Angular momentum)",
                    "Conservation of Angular Momentum"
                  ].map((concept, i) => (
                    <li key={i} className="flex gap-2 text-[11px] text-[#F8FAFC] p-2 bg-white/[0.02] border border-white/[0.04] rounded-md">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#D98372] shrink-0 mt-1" />
                      <span>{concept}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">Actions</h4>
                <Button variant="outline" className="w-full justify-start text-[11px] py-1.5 h-auto">
                  <BookOpen className="w-3.5 h-3.5 mr-2" /> Generate Flashcards
                </Button>
                <Button variant="outline" className="w-full justify-start text-[11px] py-1.5 h-auto">
                  <Search className="w-3.5 h-3.5 mr-2" /> Find Related Notes
                </Button>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}
