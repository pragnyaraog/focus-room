"use client";

import React, { useState, useEffect } from 'react';
import NotesFilterSidebar from './NotesFilterSidebar';
import NotesToolbar from './NotesToolbar';
import NoteList from './NoteList';
import NoteEditor from './NoteEditor';
import EmptyNotesState from './EmptyNotesState';
import Toast from '@/components/common/Toast';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Seed notes
const DEFAULT_NOTES = [
  {
    id: 'note-1',
    title: 'Rotational Dynamics Formulas',
    content: 'Review of basic equations for rigid body rotation:\n- Moment of inertia of a solid cylinder: I = 0.5 * M * R^2\n- Moment of inertia of a thin spherical shell: I = (2/3) * M * R^2\n- Angular momentum: L = I * w\n- Torque: T = I * alpha\n- Rotational Kinetic Energy: K = 0.5 * I * w^2\n\nEnsure to study conservation of angular momentum during collision problems.',
    subject: 'Physics',
    pinned: true,
    shared: false,
    collaborators: [],
    updatedAt: '2 hours ago'
  },
  {
    id: 'note-2',
    title: 'SN1 vs SN2 Reaction Mechanisms',
    content: 'Nucleophilic substitution reactions comparison:\n\n1. SN1 (Substitution Nucleophilic Unimolecular):\n- Two-step mechanism via carbocation intermediate\n- Rate = k[Substrate]\n- Favored in polar protic solvents (H2O, EtOH)\n- Rearrangement possible, yields racemic mixture\n\n2. SN2 (Substitution Nucleophilic Bimolecular):\n- One-step concerted mechanism\n- Rate = k[Substrate][Nucleophile]\n- Favored in polar aprotic solvents (DMSO, Acetone)\n- Walden inversion of stereocenters.',
    subject: 'Chemistry',
    pinned: true,
    shared: true,
    collaborators: [
      { name: 'Aditya', email: 'aditya@studyroom.ai', avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=64&q=80' },
      { name: 'Neha', email: 'neha@studyroom.ai', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=64&q=80' }
    ],
    updatedAt: '3 hours ago'
  },
  {
    id: 'note-3',
    title: 'Calculus: Integration by Parts & Trig Subs',
    content: 'Common integration methodologies:\n\n1. Integration by Parts:\nFormula: Integral(u dv) = u*v - Integral(v du)\nChoose u using ILATE rule (Inverse trig, Logarithmic, Algebraic, Trigonometric, Exponential).\n\n2. Trigonometric Substitutions:\n- For sqrt(a^2 - x^2): substitute x = a * sin(theta)\n- For sqrt(a^2 + x^2): substitute x = a * tan(theta)\n- For sqrt(x^2 - a^2): substitute x = a * sec(theta)',
    subject: 'Mathematics',
    pinned: false,
    shared: false,
    collaborators: [],
    updatedAt: 'Yesterday'
  },
  {
    id: 'note-4',
    title: 'Graph Traversals: DFS and BFS Implementations',
    content: 'Standard algorithms for graph traversal in Computer Science:\n\n1. Depth First Search (DFS):\n- Explores as deep as possible before backtracking\n- Implemented using recursion or an explicit Stack\n- Time Complexity: O(V + E)\n- Space Complexity: O(V) for recursion stack\n\n2. Breadth First Search (BFS):\n- Explores neighbors layer by layer\n- Implemented iteratively using a Queue\n- Time Complexity: O(V + E)\n- Shortest path in unweighted graphs.',
    subject: 'Computer Science',
    pinned: false,
    shared: true,
    collaborators: [
      { name: 'Rohan', email: 'rohan@studyroom.ai', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=64&q=80' }
    ],
    updatedAt: '2 days ago'
  },
  {
    id: 'note-5',
    title: 'Thermodynamics: First Law and Gas Processes',
    content: 'Key topics in thermodynamics:\n\n- First Law of Thermodynamics: dQ = dU + dW\n- Work done during expansion: W = Integral(P dV)\n\nGas processes equations:\n1. Isothermal: Temp is constant (dT=0). PV = constant. W = nRT * ln(V2/V1)\n2. Isobaric: Pressure is constant (dP=0). W = P * (V2 - V1)\n3. Isochoric: Volume is constant (dV=0). W = 0, dQ = dU\n4. Adiabatic: No heat exchange (dQ=0). P * V^gamma = constant.',
    subject: 'Physics',
    pinned: false,
    shared: false,
    collaborators: [],
    updatedAt: '3 days ago'
  },
  {
    id: 'note-6',
    title: 'Linear Algebra: Basis and Vector Space Dimensions',
    content: 'Linear algebra review:\n- A set of vectors v1, ..., vn is linearly independent if c1*v1 + ... + cn*vn = 0 implies all coefficients ci = 0.\n- Basis of a vector space: a linearly independent set of vectors that spans the vector space.\n- Dimension: The number of vectors in any basis of the vector space.\n- Rank-Nullity Theorem: Rank(A) + Nullity(A) = n (number of columns).',
    subject: 'Mathematics',
    pinned: false,
    shared: false,
    collaborators: [],
    updatedAt: '5 days ago'
  },
  {
    id: 'note-7',
    title: 'Organic Chemistry Reagents Summary',
    content: 'Common reagents to memorize for exams:\n\n1. Reducing Agents:\n- LiAlH4 (LAH): Strong reducer. Reduces aldehydes, ketones, esters, carboxylic acids to alcohols.\n- NaBH4: Mild reducer. Reduces only aldehydes and ketones to alcohols.\n\n2. Oxidizing Agents:\n- PCC (Pyridinium chlorochromate): Mild oxidizer. Converts primary alcohols to aldehydes (stops at aldehyde).\n- KMnO4: Strong oxidizer. Converts primary alcohols/aldehydes to carboxylic acids.',
    subject: 'Chemistry',
    pinned: false,
    shared: false,
    collaborators: [],
    updatedAt: '1 week ago'
  },
  {
    id: 'note-8',
    title: 'Binary Search Tree (BST) Operations',
    content: 'Data structures core concepts:\n\n- Binary Search Tree condition: For every node, left children are smaller and right children are larger.\n- Inorder traversal of a BST yields elements in sorted order.\n- Operations Complexity (Search, Insert, Delete):\n  - Average Case: O(log N)\n  - Worst Case (skewed tree): O(N)\n- Balancing algorithms: AVL trees, Red-Black trees.',
    subject: 'Computer Science',
    pinned: false,
    shared: false,
    collaborators: [],
    updatedAt: '2 weeks ago'
  }
];

const SUBJECTS_INFO = [
  { name: 'Physics', color: '#B36357' },
  { name: 'Chemistry', color: '#E28743' },
  { name: 'Mathematics', color: '#3B82F6' },
  { name: 'Computer Science', color: '#10B981' }
];

export default function NotesShell({ initialNoteId = null }) {
  // Main states
  const [notes, setNotes] = useState([]);
  const [activeNoteId, setActiveNoteId] = useState(initialNoteId);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // States for loaders and errors (simulated for testing)
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  // Load from sessionStorage
  useEffect(() => {
    // Simulate initial load delay
    const timer = setTimeout(() => {
      if (typeof window !== 'undefined') {
        try {
          const cached = sessionStorage.getItem('studyroom_notes');
          if (cached) {
            setNotes(JSON.parse(cached));
          } else {
            setNotes(DEFAULT_NOTES);
            sessionStorage.setItem('studyroom_notes', JSON.stringify(DEFAULT_NOTES));
          }
        } catch (e) {
          console.error("Failed to load notes from session storage", e);
          setNotes(DEFAULT_NOTES);
        }
      }
      setIsLoading(false);
    }, 400);

    return () => clearTimeout(timer);
  }, []);

  // Save changes to state + cache
  const updateNotesState = (newNotesList) => {
    setNotes(newNotesList);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('studyroom_notes', JSON.stringify(newNotesList));
      } catch (e) {
        console.error("Failed to cache notes", e);
      }
    }
  };

  const triggerToast = (message) => {
    setToastMessage(message);
    setToastOpen(true);
  };

  // Note actions
  const handleOpenNote = (id) => {
    setActiveNoteId(id);
    // Push route state or query to router if desired, but local component state drives views seamlessly
  };

  const handleBackToList = () => {
    setActiveNoteId(null);
  };

  const handleUpdateNote = (updatedNote) => {
    // Check if it's an edit or a new note addition
    const exists = notes.some(n => n.id === updatedNote.id);
    let newList;
    if (exists) {
      newList = notes.map(n => n.id === updatedNote.id ? updatedNote : n);
    } else {
      newList = [updatedNote, ...notes];
    }
    updateNotesState(newList);
  };

  const handleNewNote = () => {
    const newNote = {
      id: `note-${Date.now()}`,
      title: '',
      content: '',
      subject: 'Physics',
      pinned: false,
      shared: false,
      collaborators: [],
      updatedAt: 'Just now'
    };
    const newList = [newNote, ...notes];
    updateNotesState(newList);
    setActiveNoteId(newNote.id);
    triggerToast('New note created');
  };

  const handlePinNote = (id) => {
    const note = notes.find(n => n.id === id);
    if (!note) return;
    const updated = { ...note, pinned: !note.pinned };
    const newList = notes.map(n => n.id === id ? updated : n);
    updateNotesState(newList);
    triggerToast(updated.pinned ? 'Note pinned' : 'Note unpinned');
  };

  const handleShareNote = (id) => {
    // Just opens the note edit share modal natively or focuses it
    // In this view, we can trigger the active note to open the modal
    const note = notes.find(n => n.id === id);
    if (!note) return;
    triggerToast(`Sharing note: ${note.title || 'Untitled'}`);
  };

  const handleDeleteNote = (id) => {
    const newList = notes.filter(n => n.id !== id);
    updateNotesState(newList);
    if (activeNoteId === id) {
      setActiveNoteId(null);
    }
    triggerToast('Note deleted');
  };

  // Counts for sidebar filter badges
  const counts = {
    all: notes.length,
    pinned: notes.filter(n => n.pinned).length,
    shared: notes.filter(n => n.shared).length
  };

  const subjectsWithCounts = SUBJECTS_INFO.map(sub => ({
    ...sub,
    count: notes.filter(n => n.subject === sub.name).length
  }));

  // Filtering + Searching logic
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
      return titleMatch || contentMatch;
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
            setIsLoading(true);
            setTimeout(() => setIsLoading(false), 500);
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
