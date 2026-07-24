"use client";

import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft, Pin, Share2, MoreVertical, Trash2,
  Copy, ArrowUpRight, Check, AlertCircle, RefreshCw
} from 'lucide-react';
import NoteEditorToolbar from './NoteEditorToolbar';
import ShareNoteModal from './ShareNoteModal';
import DeleteNoteConfirm from './DeleteNoteConfirm';
import SummaryModal from './SummaryModal';
import Toast from '@/components/common/Toast';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from '@/components/ui/dropdown-menu';
import { updateNote, togglePin as togglePinAction } from '@/app/actions/notes';
import { summarizeNote } from '@/app/actions/summarize';

const subjectOptions = ['Physics', 'Chemistry', 'Mathematics', 'Computer Science'];

export default function NoteEditor({
  note,
  onUpdateNote,
  onBack,
  onDeleteNote,
  onDuplicateNote,
}) {
  const [title, setTitle] = useState(note?.title || '');
  const [content, setContent] = useState(note?.content || '');
  const [subject, setSubject] = useState(note?.subject || 'Physics');
  const [pinned, setPinned] = useState(note?.pinned || false);
  const [collaborators, setCollaborators] = useState(note?.collaborators || []);
  
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // AI Summary panel state
  const [showSummaryPanel, setShowSummaryPanel] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [summaryError, setSummaryError] = useState('');

  // Toast state for inline feedback
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);
  const triggerToast = (msg) => { setToastMessage(msg); setToastOpen(true); };

  const textareaRef = useRef(null);
  const isFirstMount = useRef(true);

  // Auto-expand textarea
  const adjustHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [content]);

  // Synchronize when the loaded note changes
  useEffect(() => {
    if (note) {
      setTitle(note.title || '');
      setContent(note.content || '');
      setSubject(note.subject || 'Physics');
      setPinned(note.pinned || false);
      setCollaborators(note.collaborators || []);
      setSaveStatus('idle');
    }
  }, [note?.id]);

  // Debounced auto-save — calls real Supabase updateNote server action
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    setSaveStatus('saving');
    const delay = setTimeout(async () => {
      try {
        // Optimistically update parent state
        const optimistic = {
          ...note,
          title,
          content,
          subject,
          pinned,
          collaborators,
          updatedAt: 'Just now'
        };
        onUpdateNote(optimistic);

        // Persist to Supabase
        const { error } = await updateNote(note.id, { title, content, subject });
        if (error) {
          console.error('[NoteEditor] auto-save error:', error.message);
          setSaveStatus('error');
          return;
        }
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 1500);
      } catch (err) {
        console.error('[NoteEditor] auto-save exception:', err);
        setSaveStatus('error');
      }
    }, 1000);

    return () => clearTimeout(delay);
  }, [title, content, subject, pinned, collaborators]);

  const handleFormat = (type) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selectedText = text.substring(start, end);

    let replacement = '';
    // Apply markdown-style wrapping to selected text
    switch (type) {
      case 'bold':
        replacement = `**${selectedText || 'bold text'}**`;
        break;
      case 'italic':
        replacement = `*${selectedText || 'italic text'}*`;
        break;
      case 'heading':
        replacement = `\n# ${selectedText || 'Heading'}\n`;
        break;
      case 'bullet':
        replacement = `\n- ${selectedText || 'list item'}\n`;
        break;
      case 'number':
        replacement = `\n1. ${selectedText || 'list item'}\n`;
        break;
      case 'code':
        replacement = `\n\`\`\`\n${selectedText || 'code block'}\n\`\`\`\n`;
        break;
      case 'link':
        replacement = `[${selectedText || 'link text'}](https://example.com)`;
        break;
      default:
        return;
    }

    const newValue = text.substring(0, start) + replacement + text.substring(end);
    setContent(newValue);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start, start + replacement.length);
    }, 0);
  };

  const handleSummarize = async () => {
    // Guard: don't open empty-note panel
    if (!content || content.trim().length < 20) {
      triggerToast('Add some content to your note before summarizing.');
      return;
    }

    // Open panel immediately and show loading
    setIsSummarizing(true);
    setSummaryText('');
    setSummaryError('');
    setShowSummaryPanel(true);

    try {
      const result = await summarizeNote({
        content,
        title: title || 'Untitled Note',
        subject,
      });

      if (result.success) {
        setSummaryText(result.summary);
      } else {
        setSummaryError(
          result.error ||
          'Gemini could not generate a summary. Please try again.'
        );
      }
    } catch (err) {
      console.error('[NoteEditor] summarize error:', err);
      setSummaryError(
        'An unexpected error occurred while summarizing. Please try again.'
      );
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleRetrySummarize = () => {
    handleSummarize();
  };

  const handleRetrySave = async () => {
    setSaveStatus('saving');
    try {
      const { error } = await updateNote(note.id, { title, content, subject });
      if (error) {
        setSaveStatus('error');
        return;
      }
      const updated = {
        ...note, title, content, subject, pinned, collaborators, updatedAt: 'Just now'
      };
      onUpdateNote(updated);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 1500);
    } catch {
      setSaveStatus('error');
    }
  };

  const handleDuplicate = async () => {
    if (!onDuplicateNote) return;
    const duplicated = await onDuplicateNote(note.id);
    if (duplicated) {
      // The parent (NotesShell) already adds the note to state and shows toast.
      // We don't need to do anything else here.
    }
  };

  const handleExport = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 15;
      const maxWidth = pageWidth - margin * 2;
      let y = margin;

      // Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      const titleText = title || 'Untitled Note';
      const titleLines = doc.splitTextToSize(titleText, maxWidth);
      doc.text(titleLines, margin, y);
      y += titleLines.length * 8 + 4;

      // Subject badge
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120, 120, 120);
      doc.text(`Subject: ${subject}`, margin, y);
      y += 8;

      // Divider line
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;

      // Content body
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      const contentText = content || '';
      const contentLines = doc.splitTextToSize(contentText, maxWidth);
      const lineHeight = 5;
      const pageHeight = doc.internal.pageSize.getHeight();

      for (const line of contentLines) {
        if (y + lineHeight > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
        doc.text(line, margin, y);
        y += lineHeight;
      }

      const filename = `${(title || 'Untitled Note').replace(/[^a-zA-Z0-9 ]/g, '').trim()}.pdf`;
      doc.save(filename);
      triggerToast('Note exported as PDF');
    } catch (err) {
      console.error('[NoteEditor] PDF export error:', err);
      triggerToast('Failed to export PDF');
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0D0F12] relative">
      {/* Top Header Row */}
      <div className="flex items-center justify-between gap-4 p-4 border-b border-[#2A2D33]/40 bg-[#1D1D22]/20">
        {/* Back Link */}
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-[#9E9B9A] hover:text-[#FDFDFD] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] py-1 px-2 rounded"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Notes</span>
        </button>

        {/* Right side actions */}
        <div className="flex items-center gap-3">
          {/* Save Status Indicators */}
          <div className="text-[10px] font-medium flex items-center gap-1.5">
            {saveStatus === 'saving' && (
              <span className="text-[#737171] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#737171] animate-ping" />
                Saving...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-[#22C55E] flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="text-[#C15B4E] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Couldn't save
                <button
                  onClick={handleRetrySave}
                  className="p-0.5 rounded hover:bg-white/[0.04] text-[#C15B4E]"
                  title="Retry Save"
                  aria-label="Retry Save"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          {/* Pin action */}
          <button
            onClick={() => setPinned(!pinned)}
            className={`p-2 rounded-lg border border-[#2A2D33] hover:bg-white/[0.04] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] ${
              pinned ? 'text-[#D9A441] border-[#D9A441]/40' : 'text-[#737171] hover:text-[#FDFDFD]'
            }`}
            title={pinned ? 'Unpin note' : 'Pin note'}
            aria-label="Pin note"
          >
            <Pin className={`w-4 h-4 ${pinned ? 'fill-[#D9A441]' : ''}`} />
          </button>

          {/* Share Action */}
          <button
            onClick={() => setShowShareModal(true)}
            className="p-2 rounded-lg border border-[#2A2D33] hover:bg-white/[0.04] text-[#737171] hover:text-[#FDFDFD] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
            title="Share note"
            aria-label="Share note"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {/* Kebab action dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger className="p-2 rounded-lg border border-[#2A2D33] hover:bg-white/[0.04] text-[#737171] hover:text-[#FDFDFD] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]">
              <MoreVertical className="w-4 h-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="right">
              <DropdownMenuItem onClick={handleDuplicate}>
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate Note</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExport}>
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShowDeleteModal(true)} destructive={true}>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Note</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Editor Content Layout */}
      <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 space-y-4">
        <div className="max-w-[760px] mx-auto space-y-4">
          
          {/* Note Metadata Block */}
          <div className="flex flex-wrap items-center gap-4 bg-[#1D1D22]/40 p-3 rounded-lg border border-[#2A2D33]/40">
            {/* Subject Selector Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#737171] font-semibold uppercase">Subject</span>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="bg-[#0D0F12] border border-[#2A2D33] text-[#FDFDFD] text-xs font-semibold py-1 px-2.5 rounded-lg focus:outline-none focus:border-[#B36357] transition-colors cursor-pointer"
              >
                {subjectOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* Last Edited Timestamp */}
            <div className="text-[10px] text-[#737171]">
              Last edited: <span className="text-[#9E9B9A] font-semibold">{note?.updatedAt || 'Recently'}</span>
            </div>


          </div>

          {/* Large Editable Title */}
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled Note"
            className="w-full bg-transparent text-2xl font-bold text-[#FDFDFD] border-0 border-b border-transparent hover:border-[#2A2D33]/50 focus:border-[#B36357] outline-none transition-colors py-1.5 placeholder-[#737171]"
          />

          {/* Formatting Toolbar */}
          <NoteEditorToolbar
            onFormat={handleFormat}
            onSummarize={handleSummarize}
            isSummarizing={isSummarizing}
          />

          {/* Body Content Textarea */}
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Start typing your study notes here (Markdown supported)..."
            className="w-full bg-transparent text-sm leading-relaxed text-[#FDFDFD] placeholder-[#737171] border-0 outline-none resize-none focus:ring-0 min-h-[300px] py-2"
            style={{ fontFamily: 'inherit' }}
          />
        </div>
      </div>

      {/* Modals */}
      {showShareModal && (
        <ShareNoteModal
          open={showShareModal}
          onOpenChange={setShowShareModal}
          note={note}
          onUpdateCollaborators={(id, collabs) => {
            setCollaborators(collabs);
          }}
        />
      )}

      {showDeleteModal && (
        <DeleteNoteConfirm
          open={showDeleteModal}
          onOpenChange={setShowDeleteModal}
          onConfirm={() => {
            onDeleteNote(note.id);
            onBack();
          }}
        />
      )}

      {/* AI Summary side panel */}
      <SummaryModal
        open={showSummaryPanel}
        onClose={() => setShowSummaryPanel(false)}
        isLoading={isSummarizing}
        summary={summaryText}
        error={summaryError}
        onRetry={handleRetrySummarize}
      />

      {/* Inline Toast */}
      <Toast
        message={toastMessage}
        open={toastOpen}
        onClose={() => setToastOpen(false)}
      />
    </div>
  );
}
