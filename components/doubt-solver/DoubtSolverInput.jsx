"use client";

import React, { useRef, useEffect } from 'react';
import { Paperclip, Send, X, File } from 'lucide-react';
import SubjectModeSelector from './SubjectModeSelector';

export default function DoubtSolverInput({
  query = '',
  setQuery,
  subject = 'General',
  setSubject,
  attachedFile = null,
  setAttachedFile,
  onSubmit,
  textareaRef,
}) {
  const fileInputRef = useRef(null);

  // Auto-resize textarea height
  useEffect(() => {
    const textarea = textareaRef?.current;
    if (textarea) {
      textarea.style.height = 'auto';
      // Restrict max height to ~130px (approx 6 lines)
      textarea.style.height = `${Math.min(textarea.scrollHeight, 130)}px`;
    }
  }, [query, textareaRef]);

  const handleKeyDown = (e) => {
    // Submit on Enter key press without Shift key
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachedFile({
        name: file.name,
        size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        type: file.type,
      });
    }
  };

  const handleRemoveFile = () => {
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSend = () => {
    if (!query.trim() && !attachedFile) return;
    onSubmit(query.trim(), attachedFile);
  };

  const isSendDisabled = !query.trim() && !attachedFile;

  return (
    <div className="w-full bg-[#1D1D22] border-t border-[#2A2D33] p-4 select-none">
      <div className="max-w-[720px] mx-auto space-y-3">
        {/* Top bar: Subject Mode Selector */}
        <div className="flex items-center justify-between">
          <SubjectModeSelector value={subject} onChange={setSubject} />
        </div>

        {/* Textarea container card */}
        <div className="relative border border-[#2A2D33] bg-[#0D0F12]/40 rounded-xl overflow-hidden focus-within:border-[#B36357] focus-within:ring-1 focus-within:ring-[#B36357]/20 transition duration-150 flex flex-col">
          {/* File Attachment Preview Bar */}
          {attachedFile && (
            <div className="flex items-center justify-between mx-3 mt-3 px-3 py-2 bg-[#1D1D22] border border-[#2A2D33] rounded-lg animate-in slide-in-from-top-1 duration-150">
              <div className="flex items-center gap-2 min-w-0">
                <File className="h-4 w-4 text-[#B36357] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#FDFDFD] truncate max-w-[200px] sm:max-w-md">
                    {attachedFile.name}
                  </p>
                  <p className="text-[9px] text-[#737171] font-medium">
                    {attachedFile.size} · PDF Document
                  </p>
                </div>
              </div>
              <button
                onClick={handleRemoveFile}
                className="p-1 rounded-full text-[#737171] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/40 transition"
                title="Remove attached file"
                aria-label="Remove attachment"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Text Area Row */}
          <div className="flex items-end gap-2 px-3 py-2.5">
            {/* Attachment paperclip button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-lg hover:bg-[#2A2D33]/60 text-[#737171] hover:text-[#FDFDFD] transition shrink-0 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
              title="Attach study sheet or document (PDF/Image)"
              aria-label="Attach file"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="application/pdf,image/*"
              className="hidden"
            />

            {/* Input field */}
            <textarea
              ref={textareaRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Ask a question or paste your doubt..."
              className="flex-1 bg-transparent text-xs text-[#FDFDFD] placeholder:text-[#737171] outline-none resize-none py-1.5 leading-relaxed font-semibold focus:outline-none"
              style={{ minHeight: '32px' }}
            />

            {/* Send button */}
            <button
              onClick={handleSend}
              disabled={isSendDisabled}
              className={`p-2 rounded-lg transition duration-150 shrink-0 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] ${
                isSendDisabled
                  ? 'bg-[#B36357]/40 text-[#0D0F12]/40 cursor-not-allowed'
                  : 'bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12]'
              }`}
              title="Submit doubt"
              aria-label="Send query"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
