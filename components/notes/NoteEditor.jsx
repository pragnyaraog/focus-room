"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronLeft, Pin, Share2, MoreVertical, Trash2,
  Copy, ArrowUpRight, Check, AlertCircle, RefreshCw, BookOpen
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

// ─── Lightweight markdown → HTML renderer ────────────────────────────────────
function markdownToHtml(md) {
  if (!md) return '';

  const lines = md.split('\n');
  const out = [];
  let inCode = false;
  let codeBuffer = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Fenced code blocks
    if (line.trim().startsWith('```')) {
      if (!inCode) {
        inCode = true;
        codeBuffer = [];
      } else {
        inCode = false;
        const escaped = codeBuffer.join('\n')
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        out.push(`<pre><code>${escaped}</code></pre>`);
        codeBuffer = [];
      }
      continue;
    }
    if (inCode) { codeBuffer.push(line); continue; }

    // Headings
    if (/^### /.test(line)) { out.push(`<h3>${inlineFormat(line.slice(4))}</h3>`); continue; }
    if (/^## /.test(line))  { out.push(`<h2>${inlineFormat(line.slice(3))}</h2>`); continue; }
    if (/^# /.test(line))   { out.push(`<h1>${inlineFormat(line.slice(2))}</h1>`); continue; }

    // Unordered list
    if (/^[-*] /.test(line)) { out.push(`<li>${inlineFormat(line.slice(2))}</li>`); continue; }

    // Ordered list
    if (/^\d+\. /.test(line)) { out.push(`<li>${inlineFormat(line.replace(/^\d+\. /, ''))}</li>`); continue; }

    // Blockquote
    if (/^> /.test(line)) { out.push(`<blockquote>${inlineFormat(line.slice(2))}</blockquote>`); continue; }

    // HR
    if (/^---+$/.test(line.trim())) { out.push('<hr />'); continue; }

    // Empty line → paragraph break
    if (line.trim() === '') { out.push('<br />'); continue; }

    // Regular paragraph
    out.push(`<p>${inlineFormat(line)}</p>`);
  }

  // Wrap consecutive <li> items in <ul>
  let html = out.join('');
  html = html.replace(/(<li>.*?<\/li>)+/gs, (m) => `<ul>${m}</ul>`);

  return html;
}

function inlineFormat(text) {
  // Escape HTML first (except we want to keep the result as HTML)
  let t = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Bold + italic: ***text***
  t = t.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  // Bold: **text**
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Italic: *text* or _text_
  t = t.replace(/\*(.+?)\*/g, '<em>$1</em>');
  t = t.replace(/_(.+?)_/g, '<em>$1</em>');
  // Inline code: `code`
  t = t.replace(/`(.+?)`/g, '<code>$1</code>');
  // Strikethrough: ~~text~~
  t = t.replace(/~~(.+?)~~/g, '<del>$1</del>');
  // Link: [text](url)
  t = t.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  return t;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function NoteEditor({
  note,
  onUpdateNote,
  onBack,
  onDeleteNote,
  onDuplicateNote,
}) {
  const [title, setTitle] = useState(note?.title || '');
  const [content, setContent] = useState(note?.content || '');
  const [subject, setSubject] = useState(note?.subject || '');
  const [pinned, setPinned] = useState(note?.pinned || false);
  const [collaborators, setCollaborators] = useState(note?.collaborators || []);

  // Editor mode: 'write' (plain textarea) | 'preview' (rendered HTML)
  const [editorMode, setEditorMode] = useState('write');

  const [saveStatus, setSaveStatus] = useState('idle');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showSummaryPanel, setShowSummaryPanel] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [summaryError, setSummaryError] = useState('');

  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);
  const triggerToast = (msg) => { setToastMessage(msg); setToastOpen(true); };

  const textareaRef = useRef(null);
  const isFirstMount = useRef(true);

  // Auto-expand textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea && editorMode === 'write') {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [content, editorMode]);

  // Sync note state when note changes
  useEffect(() => {
    if (note) {
      setTitle(note.title || '');
      setContent(note.content || '');
      setSubject(note.subject || '');
      setPinned(note.pinned || false);
      setCollaborators(note.collaborators || []);
      setSaveStatus('idle');
    }
  }, [note?.id]);

  // Debounced auto-save
  useEffect(() => {
    if (isFirstMount.current) { isFirstMount.current = false; return; }

    setSaveStatus('saving');
    const delay = setTimeout(async () => {
      try {
        const optimistic = { ...note, title, content, subject, pinned, collaborators, updatedAt: 'Just now' };
        onUpdateNote(optimistic);

        const { error } = await updateNote(note.id, { title, content, subject });
        if (error) { setSaveStatus('error'); return; }
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 1500);
      } catch {
        setSaveStatus('error');
      }
    }, 1000);

    return () => clearTimeout(delay);
  }, [title, content, subject, pinned, collaborators]);

  // ── Toolbar format handler (always inserts markdown syntax) ─────────────────
  const handleFormat = (type) => {
    // In preview mode, switch to write first
    if (editorMode === 'preview') {
      setEditorMode('write');
      setTimeout(() => applyFormat(type), 50);
      return;
    }
    applyFormat(type);
  };

  const applyFormat = (type) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.focus();
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selectedText = text.substring(start, end);

    let prefix = '', suffix = '', placeholder = '';

    switch (type) {
      case 'bold':    prefix = '**'; suffix = '**'; placeholder = 'bold text'; break;
      case 'italic':  prefix = '*';  suffix = '*';  placeholder = 'italic text'; break;
      case 'heading': prefix = '\n# '; suffix = '\n'; placeholder = 'Heading'; break;
      case 'bullet':  prefix = '\n- '; suffix = '\n'; placeholder = 'list item'; break;
      case 'number':  prefix = '\n1. '; suffix = '\n'; placeholder = 'list item'; break;
      case 'code':    prefix = '\n```\n'; suffix = '\n```\n'; placeholder = 'code block'; break;
      case 'link': {
        const linkText = selectedText || 'link text';
        const replacement = `[${linkText}](https://example.com)`;
        const newValue = text.substring(0, start) + replacement + text.substring(end);
        setContent(newValue);
        const urlStart = start + linkText.length + 3;
        setTimeout(() => {
          textarea.focus();
          textarea.setSelectionRange(urlStart, urlStart + 'https://example.com'.length);
        }, 0);
        return;
      }
      default: return;
    }

    const inner = selectedText || placeholder;
    const replacement = prefix + inner + suffix;
    const newValue = text.substring(0, start) + replacement + text.substring(end);
    setContent(newValue);

    const innerStart = start + prefix.length;
    const innerEnd = innerStart + inner.length;
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(innerStart, innerEnd);
    }, 0);
  };

  const handleSummarize = async () => {
    if (!content || content.trim().length < 20) {
      triggerToast('Add some content to your note before summarizing.');
      return;
    }
    setIsSummarizing(true);
    setSummaryText('');
    setSummaryError('');
    setShowSummaryPanel(true);

    try {
      const result = await summarizeNote({ noteId: note.id, draftContent: content });
      if (result.success) setSummaryText(result.summary);
      else setSummaryError(result.error || 'Gemini could not generate a summary. Please try again.');
    } catch {
      setSummaryError('An unexpected error occurred while summarizing. Please try again.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleRetrySave = async () => {
    setSaveStatus('saving');
    try {
      const { error } = await updateNote(note.id, { title, content, subject });
      if (error) { setSaveStatus('error'); return; }
      onUpdateNote({ ...note, title, content, subject, pinned, collaborators, updatedAt: 'Just now' });
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 1500);
    } catch {
      setSaveStatus('error');
    }
  };

  const handleDuplicate = async () => {
    if (!onDuplicateNote) return;
    await onDuplicateNote(note.id);
  };

  const handleExport = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 15;
      const maxWidth = pageWidth - margin * 2;
      let y = margin;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      const titleLines = doc.splitTextToSize(title || 'Untitled Note', maxWidth);
      doc.text(titleLines, margin, y);
      y += titleLines.length * 8 + 4;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120, 120, 120);
      if (subject) { doc.text(`Subject: ${subject}`, margin, y); y += 8; }

      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;

      doc.setTextColor(30, 30, 30);
      doc.setFontSize(11);
      const contentLines = doc.splitTextToSize(content || '', maxWidth);
      const lineHeight = 5;
      const pageHeight = doc.internal.pageSize.getHeight();
      for (const line of contentLines) {
        if (y + lineHeight > pageHeight - margin) { doc.addPage(); y = margin; }
        doc.text(line, margin, y);
        y += lineHeight;
      }

      const filename = `${(title || 'Untitled Note').replace(/[^a-zA-Z0-9 ]/g, '').trim()}.pdf`;
      doc.save(filename);
      triggerToast('Note exported as PDF');
    } catch {
      triggerToast('Failed to export PDF');
    }
  };

  const renderedHtml = markdownToHtml(content);

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0D0F12] relative">
      {/* Top Header Row */}
      <div className="flex items-center justify-between gap-4 p-4 border-b border-[#2A2D33]/40 bg-[#1D1D22]/20">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-[#9E9B9A] hover:text-[#FDFDFD] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] py-1 px-2 rounded"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Notes</span>
        </button>

        <div className="flex items-center gap-3">
          {/* Save Status */}
          <div className="text-[10px] font-medium flex items-center gap-1.5">
            {saveStatus === 'saving' && (
              <span className="text-[#737171] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#737171] animate-ping" />
                Saving...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-[#22C55E] flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Saved
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="text-[#C15B4E] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Couldn't save
                <button onClick={handleRetrySave} className="p-0.5 rounded hover:bg-white/[0.04] text-[#C15B4E]" title="Retry Save">
                  <RefreshCw className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          {/* Write / Preview toggle */}
          <div className="flex items-center bg-[#1D1D22] border border-[#2A2D33] rounded-lg p-0.5 text-[10px] font-semibold">
            <button
              onClick={() => setEditorMode('write')}
              className={`px-2.5 py-1 rounded-md transition-colors ${editorMode === 'write' ? 'bg-[#B36357] text-[#0D0F12]' : 'text-[#737171] hover:text-[#FDFDFD]'}`}
            >
              Write
            </button>
            <button
              onClick={() => setEditorMode('preview')}
              className={`px-2.5 py-1 rounded-md transition-colors ${editorMode === 'preview' ? 'bg-[#B36357] text-[#0D0F12]' : 'text-[#737171] hover:text-[#FDFDFD]'}`}
            >
              Preview
            </button>
          </div>

          {/* Pin */}
          <button
            onClick={() => setPinned(!pinned)}
            className={`p-2 rounded-lg border border-[#2A2D33] hover:bg-white/[0.04] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] ${pinned ? 'text-[#D9A441] border-[#D9A441]/40' : 'text-[#737171] hover:text-[#FDFDFD]'}`}
            title={pinned ? 'Unpin note' : 'Pin note'}
            aria-label="Pin note"
          >
            <Pin className={`w-4 h-4 ${pinned ? 'fill-[#D9A441]' : ''}`} />
          </button>

          {/* Share */}
          <button
            onClick={() => setShowShareModal(true)}
            className="p-2 rounded-lg border border-[#2A2D33] hover:bg-white/[0.04] text-[#737171] hover:text-[#FDFDFD] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
            title="Share note"
            aria-label="Share note"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {/* Kebab menu */}
          <DropdownMenu>
            <DropdownMenuTrigger className="p-2 rounded-lg border border-[#2A2D33] hover:bg-white/[0.04] text-[#737171] hover:text-[#FDFDFD] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]">
              <MoreVertical className="w-4 h-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="right">
              <DropdownMenuItem onClick={handleDuplicate}>
                <Copy className="w-3.5 h-3.5" /><span>Duplicate Note</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExport}>
                <ArrowUpRight className="w-3.5 h-3.5" /><span>Export PDF</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShowDeleteModal(true)} destructive={true}>
                <Trash2 className="w-3.5 h-3.5" /><span>Delete Note</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Editor Content */}
      <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 space-y-4">
        <div className="max-w-[760px] mx-auto space-y-4">

          {/* Metadata: Subject input + Timestamp */}
          <div className="flex flex-wrap items-center gap-3 bg-[#1D1D22]/40 p-3 rounded-lg border border-[#2A2D33]/40">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-3.5 h-3.5 text-[#737171] shrink-0" />
              <span className="text-[10px] text-[#737171] font-semibold uppercase tracking-wider shrink-0">Subject</span>
              <input
                type="text"
                aria-label="Note subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Physics, History, Math..."
                className="bg-transparent text-xs text-[#FDFDFD] font-medium placeholder-[#4A4A4A] border-0 outline-none min-w-[160px] max-w-[260px]"
              />
            </div>
            <div className="ml-auto text-[10px] text-[#737171] shrink-0">
              Last edited: <span className="text-[#9E9B9A] font-semibold">{note?.updatedAt || 'Recently'}</span>
            </div>
          </div>

          {/* Title */}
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

          {/* WRITE MODE: plain textarea */}
          {editorMode === 'write' && (
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Start typing your study notes here...&#10;&#10;Use markdown: **bold**, *italic*, # Heading, - list, `code`"
              className="w-full bg-transparent text-sm leading-relaxed text-[#FDFDFD] placeholder-[#4A4A4A] border-0 outline-none resize-none focus:ring-0 min-h-[300px] py-2 font-mono"
              style={{ fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace" }}
            />
          )}

          {/* PREVIEW MODE: rendered markdown */}
          {editorMode === 'preview' && (
            <div
              className="prose-note min-h-[300px] py-2 text-sm leading-relaxed text-[#FDFDFD] outline-none"
              dangerouslySetInnerHTML={{ __html: renderedHtml || '<p class="empty-hint">Nothing to preview yet — switch to Write and add some content.</p>' }}
            />
          )}
        </div>
      </div>

      {/* Prose styles injected via a style tag */}
      <style>{`
        .prose-note h1 { font-size: 1.6rem; font-weight: 700; color: #FDFDFD; margin: 1rem 0 0.4rem; line-height: 1.3; }
        .prose-note h2 { font-size: 1.25rem; font-weight: 700; color: #FDFDFD; margin: 0.9rem 0 0.35rem; }
        .prose-note h3 { font-size: 1.05rem; font-weight: 600; color: #FDFDFD; margin: 0.7rem 0 0.3rem; }
        .prose-note p  { margin: 0.2rem 0; color: #E0DFDF; }
        .prose-note strong { font-weight: 700; color: #FDFDFD; }
        .prose-note em { font-style: italic; color: #C9C7C7; }
        .prose-note del { text-decoration: line-through; color: #737171; }
        .prose-note ul { list-style: disc; padding-left: 1.4rem; margin: 0.4rem 0; }
        .prose-note li { margin: 0.15rem 0; color: #E0DFDF; }
        .prose-note code { background: #1D1D22; color: #B36357; padding: 0.1em 0.4em; border-radius: 4px; font-family: 'JetBrains Mono', monospace; font-size: 0.85em; }
        .prose-note pre { background: #1D1D22; border: 1px solid #2A2D33; border-radius: 8px; padding: 1rem; overflow-x: auto; margin: 0.6rem 0; }
        .prose-note pre code { background: none; padding: 0; color: #B8E0A0; font-size: 0.82em; }
        .prose-note blockquote { border-left: 3px solid #B36357; padding-left: 0.8rem; color: #9E9B9A; margin: 0.5rem 0; font-style: italic; }
        .prose-note hr { border: none; border-top: 1px solid #2A2D33; margin: 1rem 0; }
        .prose-note a { color: #7DA8E0; text-decoration: underline; text-underline-offset: 2px; }
        .prose-note a:hover { color: #A8C8F8; }
        .prose-note .empty-hint { color: #4A4A4A; font-style: italic; }
        .prose-note br { display: block; margin: 0.15rem 0; content: ''; }
      `}</style>

      {/* Modals */}
      {showShareModal && (
        <ShareNoteModal
          open={showShareModal}
          onOpenChange={setShowShareModal}
          note={note}
          onUpdateCollaborators={(id, collabs) => setCollaborators(collabs)}
        />
      )}

      {showDeleteModal && (
        <DeleteNoteConfirm
          open={showDeleteModal}
          onOpenChange={setShowDeleteModal}
          onConfirm={() => { onDeleteNote(note.id); onBack(); }}
        />
      )}

      <SummaryModal
        open={showSummaryPanel}
        onClose={() => setShowSummaryPanel(false)}
        isLoading={isSummarizing}
        summary={summaryText}
        error={summaryError}
        onRetry={handleSummarize}
      />

      <Toast message={toastMessage} open={toastOpen} onClose={() => setToastOpen(false)} />
    </div>
  );
}
