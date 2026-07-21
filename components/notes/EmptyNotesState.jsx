"use client";

import React from 'react';
import { FileText, Search, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function EmptyNotesState({ isSearch = false, onCreateFirst }) {
  const Icon = isSearch ? Search : FileText;
  
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 border border-dashed border-[#2A2D33] rounded-xl bg-[#1D1D22]/40 min-h-[300px]">
      <div className="w-12 h-12 rounded-full bg-[#1D1D22] border border-[#2A2D33] flex items-center justify-center mb-4 text-[#737171]">
        <Icon className="w-5 h-5" />
      </div>
      
      <h3 className="text-sm font-bold text-[#FDFDFD] mb-1.5">
        {isSearch ? 'No notes match your search' : 'No notes yet'}
      </h3>
      
      <p className="text-xs text-[#9E9B9A] max-w-sm mb-5 leading-relaxed">
        {isSearch 
          ? 'Try adjusting your search terms or filters to find what you are looking for.' 
          : 'Create study notes, cheat sheets, and summaries to organize your learning.'}
      </p>

      {!isSearch && onCreateFirst && (
        <Button
          onClick={onCreateFirst}
          className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold text-xs h-9 px-4 rounded-lg flex items-center gap-2 border-0 shadow-sm transition-all duration-150 active:scale-[0.98]"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Create your first note
        </Button>
      )}
    </div>
  );
}
