"use client";

import React from 'react';
import { MoreVertical, Pin, Share2, Trash2 } from 'lucide-react';
import SharedNoteBadge from './SharedNoteBadge';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from '@/components/ui/dropdown-menu';

const colors = ['#B36357', '#E28743', '#3B82F6', '#10B981', '#8B5CF6'];
const colorFor = (value = '') => colors[[...value].reduce((sum, char) => sum + char.charCodeAt(0), 0) % colors.length];

export default function NoteCard({
  note,
  onOpen,
  onPin,
  onShare,
  onDelete
}) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(note.id);
    }
  };

  const subjectColor = colorFor(note.subject);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(note.id)}
      onKeyDown={handleKeyDown}
      className="group outline-none rounded-xl border border-[#2A2D33] bg-[#1D1D22] p-4 text-[#FDFDFD] shadow-sm hover:border-[#B36357]/60 hover:-translate-y-0.5 transition-all duration-150 ease-in-out cursor-pointer flex flex-col justify-between min-h-[160px] focus-visible:ring-1 focus-visible:ring-[#B36357]"
    >
      {/* Top row: Title + Kebab */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="text-sm font-semibold text-[#FDFDFD] group-hover:text-white line-clamp-2 transition-colors">
          {note.title || <span className="text-[#737171] italic">Untitled Note</span>}
        </h3>
        
        {/* Actions Dropdown Wrapper */}
        <div onClick={(e) => e.stopPropagation()} className="shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger className="p-1 rounded-md text-[#737171] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/40 transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]">
              <MoreVertical className="w-4 h-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="right">
              <DropdownMenuItem onClick={() => onPin(note.id)}>
                <Pin className={`w-3.5 h-3.5 ${note.pinned ? 'text-[#D9A441] fill-[#D9A441]' : ''}`} />
                <span>{note.pinned ? 'Unpin Note' : 'Pin Note'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onShare(note.id)}>
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Note</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDelete(note.id)} destructive={true}>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Note</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Content Preview */}
      <p className="text-xs text-[#9E9B9A] line-clamp-3 leading-relaxed mb-4 flex-1">
        {note.aiSummary && (
          <span className="text-[10px] bg-[#6366F1]/10 text-[#8B5CF6] border border-[#6366F1]/20 px-1.5 py-0.5 rounded mr-1.5 font-medium inline-block shrink-0">
            AI Summary
          </span>
        )}
        {note.content || <span className="text-[#737171] italic">No content...</span>}
      </p>

      {/* Bottom row */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2A2D33]/40 mt-auto">
        <div className="flex items-center gap-2.5">
          {/* Subject Badge */}
          {note.subject && (
            <div className="flex items-center gap-1.5 bg-[#0D0F12] border border-[#2A2D33] px-2 py-0.5 rounded-full text-[10px] font-medium text-[#9E9B9A]">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: subjectColor }} />
              {note.subject}
            </div>
          )}

          {/* Shared Badge */}
          {note.shared && (
            <SharedNoteBadge collaborators={note.collaborators} />
          )}
        </div>

        {/* Right side of bottom row: Pin indicator & timestamp */}
        <div className="flex items-center gap-2 text-[10px] text-[#737171]">
          {note.pinned && (
            <Pin className="w-3 h-3 text-[#D9A441] fill-[#D9A441] shrink-0" title="Pinned Note" />
          )}
          <span>{note.updatedAt || 'Recently'}</span>
        </div>
      </div>
    </div>
  );
}
