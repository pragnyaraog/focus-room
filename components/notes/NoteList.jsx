"use client";

import React from 'react';
import NoteCard from './NoteCard';
import { Pin, Share2, Trash2, FileText, MoreVertical } from 'lucide-react';
import SharedNoteBadge from './SharedNoteBadge';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from '@/components/ui/dropdown-menu';

const colors = ['#B36357', '#E28743', '#3B82F6', '#10B981', '#8B5CF6'];
const colorFor = (value = '') => colors[[...value].reduce((sum, char) => sum + char.charCodeAt(0), 0) % colors.length];

export default function NoteList({
  notes = [],
  viewMode = 'grid',
  onOpen,
  onPin,
  onShare,
  onDelete
}) {
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {notes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            onOpen={onOpen}
            onPin={onPin}
            onShare={onShare}
            onDelete={onDelete}
          />
        ))}
      </div>
    );
  }

  // List view (compact row layout)
  return (
    <div className="space-y-2">
      {notes.map((note) => {
        const subjectColor = colorFor(note.subject);
        
        return (
          <div
            key={note.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpen(note.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpen(note.id);
              }
            }}
            className="group flex items-center justify-between p-3.5 bg-[#1D1D22] border border-[#2A2D33] rounded-xl hover:border-[#B36357]/60 transition-all duration-150 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
          >
            {/* Left part: Title & Subject */}
            <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
              <FileText className="w-4 h-4 text-[#737171] group-hover:text-[#B36357] transition-colors shrink-0" />
              
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 min-w-0">
                <span className="text-xs font-semibold text-[#FDFDFD] truncate group-hover:text-white">
                  {note.title || <span className="text-[#737171] italic">Untitled Note</span>}
                </span>

                <div className="flex items-center gap-2 shrink-0">
                  {note.subject && (
                    <div className="flex items-center gap-1.5 bg-[#0D0F12] border border-[#2A2D33] px-2 py-0.5 rounded-full text-[9px] font-medium text-[#9E9B9A]">
                      <span className="w-1 h-1 rounded-full" style={{ backgroundColor: subjectColor }} />
                      {note.subject}
                    </div>
                  )}

                  {note.aiSummary && (
                    <span className="text-[8px] bg-[#6366F1]/10 text-[#8B5CF6] border border-[#6366F1]/20 px-1 py-0.5 rounded font-medium">
                      AI Summarized
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right part: Shared state, pinned status, updated time, dropdown */}
            <div className="flex items-center gap-4 shrink-0" onClick={(e) => e.stopPropagation()}>
              {note.shared && (
                <div className="hidden sm:block">
                  <SharedNoteBadge collaborators={note.collaborators} />
                </div>
              )}

              <div className="flex items-center gap-2 text-[10px] text-[#737171]">
                {note.pinned && (
                  <Pin className="w-3 h-3 text-[#D9A441] fill-[#D9A441] shrink-0" />
                )}
                <span className="hidden md:inline">{note.updatedAt || 'Recently'}</span>
              </div>

              {/* Kebab action menu */}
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
        );
      })}
    </div>
  );
}
