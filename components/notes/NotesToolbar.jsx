"use client";

import React from 'react';
import { Plus, Grid, List, Menu } from 'lucide-react';
import NoteSearch from './NoteSearch';
import { Button } from '@/components/ui/button';

export default function NotesToolbar({
  totalCount,
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  onNewNote,
  onToggleSidebar,
  isSidebarOpen
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#2A2D33]/40">
      {/* Left side */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="p-1.5 rounded-lg border border-[#2A2D33] hover:bg-white/[0.04] text-[#737171] hover:text-[#FDFDFD] transition-colors"
          title={isSidebarOpen ? "Hide sidebar" : "Show sidebar"}
          aria-label="Toggle sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="flex items-baseline gap-2">
          <h1 className="text-xl font-bold text-[#FDFDFD]">Notes</h1>
          <span className="text-xs text-[#737171] font-medium">({totalCount})</span>
        </div>
      </div>

      {/* Middle side: Search */}
      <div className="flex-1 max-w-md">
        <NoteSearch value={searchQuery} onChange={onSearchChange} />
      </div>

      {/* Right side */}
      <div className="flex items-center gap-3 justify-end">
        {/* Grid/List View Toggles */}
        <div className="flex items-center bg-[#1D1D22] border border-[#2A2D33] rounded-lg p-0.5">
          <button
            onClick={() => onViewModeChange('grid')}
            className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-[#B36357] text-[#0D0F12]' : 'text-[#737171] hover:text-[#FDFDFD]'}`}
            title="Grid view"
            aria-label="Grid view"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-[#B36357] text-[#0D0F12]' : 'text-[#737171] hover:text-[#FDFDFD]'}`}
            title="List view"
            aria-label="List view"
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* New Note Button */}
        <Button
          onClick={onNewNote}
          className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold text-xs h-9 px-4 rounded-lg flex items-center gap-2 border-0 shadow-sm transition-all duration-150 active:scale-[0.98]"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          New Note
        </Button>
      </div>
    </div>
  );
}
