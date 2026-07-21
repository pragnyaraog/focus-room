"use client";

import React from 'react';
import {
  Bold, Italic, List, ListOrdered, Heading, Code, Link, Sparkles
} from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';

export default function NoteEditorToolbar({ onFormat, onSummarize, isSummarizing }) {
  const tools = [
    { id: 'bold', label: 'Bold (Ctrl+B)', icon: Bold },
    { id: 'italic', label: 'Italic (Ctrl+I)', icon: Italic },
    { id: 'heading', label: 'Heading', icon: Heading },
    { id: 'bullet', label: 'Bullet List', icon: List },
    { id: 'number', label: 'Numbered List', icon: ListOrdered },
    { id: 'code', label: 'Code Block', icon: Code },
    { id: 'link', label: 'Link', icon: Link }
  ];

  return (
    <TooltipProvider>
      <div className="flex items-center justify-between gap-2 p-1.5 bg-[#1D1D22] border border-[#2A2D33] rounded-lg shrink-0 overflow-x-auto custom-scrollbar">
        <div className="flex items-center gap-1">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Tooltip key={tool.id}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => onFormat(tool.id)}
                    type="button"
                    className="p-2 rounded hover:bg-white/[0.04] text-[#9E9B9A] hover:text-[#FDFDFD] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
                    aria-label={tool.label}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">{tool.label}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        {/* AI Summarize Button - Violet outline, sparkles */}
        <button
          type="button"
          onClick={onSummarize}
          disabled={isSummarizing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/5 hover:bg-[#8B5CF6]/15 text-[#8B5CF6] hover:text-[#a78bfa] disabled:opacity-50 text-[11px] font-semibold transition-all duration-150 shrink-0"
        >
          <Sparkles className={`w-3.5 h-3.5 ${isSummarizing ? 'animate-pulse' : ''}`} />
          {isSummarizing ? 'Summarizing...' : 'AI Summarize'}
        </button>
      </div>
    </TooltipProvider>
  );
}
