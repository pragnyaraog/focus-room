"use client";

import React, { useState, useEffect, useTransition, useCallback } from 'react';
import NotesFilterSidebar from './NotesFilterSidebar';
import NotesToolbar from './NotesToolbar';
import NoteList from './NoteList';
import NoteEditor from './NoteEditor';
import EmptyNotesState from './EmptyNotesState';
import Toast from '@/components/common/Toast';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  createNote,
  updateNote,
  deleteNote,
  togglePin,
  duplicateNote,
  getMyNotes,
} from '@/app/actions/notes';

// Generate a deterministic color for any subject name
const SUBJECT_PALETTE = [
  '#B36357', '#E28743', '#3B82F6', '#10B981',
  '#8B5CF6', '#EC4899', '#F59E0B', '#14B8A6',
  '#EF4444', '#6366F1',
];
function subjectColor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return SUBJECT_PALETTE[Math.abs(hash) % SUBJECT_PALETTE.length];
}

export default function NotesShell({ initialNotes = [], initialNoteId = null }) {
  // Main states
  const [notes, setNotes] = useState(initialNotes);
  const [activeNoteId, setActiveNoteId] = useState(initialNoteId);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // States for loaders and errors
  const [isLoading, setIsLoading] = useState(initialNotes.length === 0 && !initialNoteId);
  const [hasError, setHasError] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  const [isPending, startTransition] = useTransition();

  // If no initial notes were provided (e.g. client-side nav), fetch from server
  useEffect(() => {
    if (initialNotes.length === 0 && !initialNoteId) {
      loadNotes();
    } else {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadNotes = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const { data, error } = await getMyNotes();
      if (error) {
        console.error('[NotesShell] loadNotes error:', error.message);
        setHasError(true);
      } else {
        setNotes(data || []);
      }
    } catch (err) {
      console.error('[NotesShell] loadNotes exception:', err);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const triggerToast = (message) => {
    setToastMessage(message);
    setToastOpen(true);
  };

  // ── Note actions ──────────────────────────────────────────────────────────
  const handleOpenNote = (id) => {
    setActiveNoteId(id);
  };

  const handleBackToList = () => {
    setActiveNoteId(null);
  };

  const handleUpdateNote = useCallback((updatedNote) => {
    setNotes((prev) => {
      const exists = prev.some(n => n.id === updatedNote.id);
      if (exists) {
        return prev.map(n => n.id === updatedNote.id ? updatedNote : n);
      }
      return [updatedNote, ...prev];
    });
  }, []);

  const handleNewNote = () => {
    startTransition(async () => {
      const { data, error } = await createNote();
      if (error) {
        triggerToast(`Error: ${error.message}`);
        return;
      }
      setNotes((prev) => [data, ...prev]);
      setActiveNoteId(data.id);
      triggerToast('New note created');
    });
  };

  const handlePinNote = (id) => {
    // Optimistic update
    setNotes((prev) =>
      prev.map(n => n.id === id ? { ...n, pinned: !n.pinned } : n)
    );

    startTransition(async () => {
      const { data, error } = await togglePin(id);
      if (error) {
        // Revert on error
        setNotes((prev) =>
          prev.map(n => n.id === id ? { ...n, pinned: !n.pinned } : n)
        );
        triggerToast(`Error: ${error.message}`);
        return;
      }
      setNotes((prev) =>
        prev.map(n => n.id === id ? data : n)
      );
      triggerToast(data.pinned ? 'Note pinned' : 'Note unpinned');
    });
  };

  const handleShareNote = (id) => {
    // Open the note editor which has the share modal
    const note = notes.find(n => n.id === id);
    if (!note) return;
    triggerToast(`Sharing note: ${note.title || 'Untitled'}`);
  };

  const handleDeleteNote = (id) => {
    // Optimistic: remove from local state immediately
    setNotes((prev) => prev.filter(n => n.id !== id));
    if (activeNoteId === id) {
      setActiveNoteId(null);
    }

    startTransition(async () => {
      const { error } = await deleteNote(id);
      if (error) {
        // Reload on error to restore state
        const { data } = await getMyNotes();
        if (data) setNotes(data);
        triggerToast(`Error deleting: ${error.message}`);
        return;
      }
      triggerToast('Note deleted');
    });
  };

  const handleDuplicateNote = useCallback(async (noteId) => {
    const { data, error } = await duplicateNote(noteId);
    if (error) {
      triggerToast(`Error duplicating: ${error.message}`);
      return null;
    }
    setNotes((prev) => [data, ...prev]);
    triggerToast('Note duplicated');
    return data;
  }, []);

  // ── Counts for sidebar filter badges ──────────────────────────────────────
  const counts = {
    all: notes.length,
    pinned: notes.filter(n => n.pinned).length,
    shared: notes.filter(n => n.shared).length
  };

  // ── Dynamic subjects derived from actual notes ───────────────────────────
  const subjectsWithCounts = Array.from(
    notes.reduce((map, n) => {
      const name = (n.subject || '').trim();
      if (!name) return map;
      map.set(name, (map.get(name) || 0) + 1);
      return map;
    }, new Map())
  ).map(([name, count]) => ({ name, count, color: subjectColor(name) }));

  // ── Filtering + Searching logic ───────────────────────────────────────────
  const filteredNotes = notes.filter(note => {
    // Apply sidebar filter
    if (activeFilter === 'pinned') {
      if (!note.pinned) return false;
    } else if (activeFilter === 'shared') {
      if (!note.shared) return false;
    } else if (activeFilter.startsWith('subject-')) {
      const subjectName = activeFilter.replace('subject-', '');
      if (note.subject !== subjectName) return false;
    }

    // Apply search query match
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const titleMatch = (note.title || '').toLowerCase().includes(query);
      const contentMatch = (note.content || '').toLowerCase().includes(query);
      const subjectMatch = (note.subject || '').toLowerCase().includes(query);
      return titleMatch || contentMatch || subjectMatch;
    }

    return true;
  });

  // Render Editor view
  if (activeNoteId !== null) {
    const currentNote = notes.find(n => n.id === activeNoteId);
    if (currentNote) {
      return (
        <div className="flex-1 flex flex-col min-h-full">
          <NoteEditor
            note={currentNote}
            onUpdateNote={handleUpdateNote}
            onBack={handleBackToList}
            onDeleteNote={handleDeleteNote}
            onDuplicateNote={handleDuplicateNote}
          />
          <Toast
            message={toastMessage}
            open={toastOpen}
            onClose={() => setToastOpen(false)}
          />
        </div>
      );
    }
  }

  // Render Loader/Skeleton state
  if (isLoading) {
    return (
      <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
        {/* Skeleton Sidebar */}
        <div className="w-full lg:w-[220px] bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 shrink-0 flex flex-col space-y-6">
          <div className="h-6 bg-[#2A2D33] rounded animate-pulse w-3/4" />
          <div className="space-y-3">
            <div className="h-8 bg-[#2A2D33]/60 rounded animate-pulse" />
            <div className="h-8 bg-[#2A2D33]/60 rounded animate-pulse" />
            <div className="h-8 bg-[#2A2D33]/60 rounded animate-pulse" />
          </div>
          <div className="border-t border-[#2A2D33] pt-4 space-y-3">
            <div className="h-4 bg-[#2A2D33] rounded animate-pulse w-1/2" />
            <div className="h-8 bg-[#2A2D33]/60 rounded animate-pulse" />
            <div className="h-8 bg-[#2A2D33]/60 rounded animate-pulse" />
          </div>
        </div>

        {/* Skeleton Toolbar + Cards Grid */}
        <div className="flex-1 space-y-6 w-full">
          <div className="h-10 bg-[#1D1D22] border border-[#2A2D33] rounded-lg animate-pulse w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-40 bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 space-y-4">
                <div className="h-4 bg-[#2A2D33] rounded animate-pulse w-3/4" />
                <div className="space-y-2">
                  <div className="h-3 bg-[#2A2D33]/60 rounded animate-pulse" />
                  <div className="h-3 bg-[#2A2D33]/60 rounded animate-pulse" />
                  <div className="h-3 bg-[#2A2D33]/60 rounded animate-pulse w-5/6" />
                </div>
                <div className="h-6 bg-[#2A2D33] rounded-full animate-pulse w-1/4 mt-4" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Render Error state
  if (hasError) {
    return (
      <div className="flex flex-col items-center justify-center text-center p-12 border border-[#C15B4E]/30 bg-[#C15B4E]/5 rounded-xl max-w-lg mx-auto my-12">
        <AlertCircle className="w-10 h-10 text-[#C15B4E] mb-4" />
        <h3 className="text-sm font-bold text-[#FDFDFD] mb-1.5">Couldn't load your notes</h3>
        <p className="text-xs text-[#9E9B9A] mb-5 leading-relaxed">
          An unexpected error occurred while loading your stored session notebooks. Please try reloading.
        </p>
        <Button
          onClick={() => {
            setHasError(false);
            loadNotes();
          }}
          className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold text-xs h-9 px-4 rounded-lg flex items-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start w-full relative">
      {/* Collapsible Sidebar */}
      <NotesFilterSidebar
        activeFilter={activeFilter}
        onChangeFilter={setActiveFilter}
        counts={counts}
        subjects={subjectsWithCounts}
        isOpen={isSidebarOpen}
      />

      {/* Main Grid Area */}
      <div className="flex-1 flex flex-col space-y-4 w-full min-w-0">
        <NotesToolbar
          totalCount={filteredNotes.length}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onNewNote={handleNewNote}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          isSidebarOpen={isSidebarOpen}
        />

        {/* Notes Grid/List Renders */}
        {filteredNotes.length > 0 ? (
          <div className="transition-all duration-200">
            <NoteList
              notes={filteredNotes}
              viewMode={viewMode}
              onOpen={handleOpenNote}
              onPin={handlePinNote}
              onShare={handleShareNote}
              onDelete={handleDeleteNote}
            />
          </div>
        ) : (
          <EmptyNotesState
            isSearch={!!searchQuery || activeFilter !== 'all'}
            onCreateFirst={handleNewNote}
          />
        )}
      </div>

      <Toast
        message={toastMessage}
        open={toastOpen}
        onClose={() => setToastOpen(false)}
      />
    </div>
  );
}
