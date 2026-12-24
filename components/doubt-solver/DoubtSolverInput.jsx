"use client";

import React, { useRef, useEffect, useState } from 'react';
import { Paperclip, Send, X, File, Loader2, Check, AlertTriangle } from 'lucide-react';
import { EXPLANATION_PREFERENCES } from '@/lib/langgraph/study-plan.mjs';
import SubjectModeSelector from './SubjectModeSelector';
import { listUnfinishedDocumentUploads, processDocumentFromStorage } from '@/app/actions/documents';
import { MAX_BYTES, MAX_PAGES, MAX_CHARACTERS, MAX_CHUNKS } from '@/lib/documents/limits.mjs';
import { createClient } from '@/lib/supabase/client';

export default function DoubtSolverInput({
  preference = 'auto',
  setPreference,
  pending = false,
  loading = false,
  roomScope = false,
  query = '',
  setQuery,
  subject = '',
  setSubject,
  attachedFile: draftAttachment = null,
  setAttachedFile,
  onSubmit,
  textareaRef,
}) {
  const fileInputRef = useRef(null);
  const supabase = createClient();
  const busy = useRef(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploads, setUploads] = useState(null);
  const [outcomes, setOutcomes] = useState({});
  const attachedFile = draftAttachment && (outcomes[draftAttachment.storagePath] || draftAttachment);
  const [recoveryError, setRecoveryError] = useState('');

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

  async function runUpload(operation) {
    if (busy.current) return;
    busy.current = true;
    setUploadBusy(true);
    try { await operation(); }
    catch { setRecoveryError('The upload operation failed. Check unfinished uploads before trying again.'); }
    finally {
      busy.current = false;
      setUploadBusy(false);
    }
  }

  function updateAttachment(file, status, details = {}) {
    const next = { ...file, status, ...details };
    setOutcomes((previous) => ({ ...previous, [file.storagePath]: next }));
    setAttachedFile((current) => current?.storagePath === file.storagePath ? next : current);
  }

  async function processFile(file) {
    updateAttachment(file, 'Processing...');
    try {
      const result = await processDocumentFromStorage({
        storagePath: file.storagePath, fileName: file.name, fileType: file.type, roomId: file.roomId ?? null,
      });
      if (result.success) {
        updateAttachment(file, 'Ready', { id: result.documentId, pageCount: result.pageCount });
        setUploads((items) => items?.filter(({ path }) => path !== file.storagePath) ?? null);
      } else {
        updateAttachment(file, 'error', { error: result.error });
      }
    } catch {
      updateAttachment(file, 'error', { error: 'Could not confirm indexing. Retry the same upload.' });
    }
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setRecoveryError('');
    if (!['application/pdf', 'text/plain'].includes(file.type) || !file.size || file.size > MAX_BYTES ||
        !file.name.trim() || file.name.length > 180 || /[\\/\p{Cc}\p{Cf}]/u.test(file.name)) {
      setRecoveryError('Select a non-empty PDF or UTF-8 text file of at most 10 MiB with a safe filename.');
      return;
    }

    await runUpload(async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) {
        setRecoveryError('Sign in to upload a document.');
        return;
      }
      const suffix = file.type === 'application/pdf' ? 'pdf' : 'txt';
      const attachment = {
        name: file.name, type: file.type, status: 'Uploading...',
        storagePath: `${user.id}/${crypto.randomUUID()}.${suffix}`,
      };
      setAttachedFile(attachment);
      const result = await supabase.storage.from('documents').upload(attachment.storagePath, file, { upsert: false });
      if (result.error) {
        updateAttachment(attachment, 'error', { error: 'Upload could not be confirmed. Check unfinished uploads or select the file again.' });
      } else {
        await processFile(attachment);
      }
    });
  }

  async function checkUploads() {
    setRecoveryError('');
    await runUpload(async () => {
      const result = await listUnfinishedDocumentUploads();
      if (result.error) setRecoveryError(result.error);
      else setUploads(result.uploads);
    });
  }

  async function removeUpload(file) {
    setRecoveryError('');
    if (file.status === 'Ready' || !file.storagePath) {
      setAttachedFile(null);
      return;
    }
    await runUpload(async () => {
      const { data, error } = await supabase.storage.from('documents').remove([file.storagePath]);
      if (error || !data?.length) {
        setRecoveryError('Removal could not be confirmed. Check unfinished uploads or retry removal.');
        return;
      }
      setAttachedFile((current) => current?.storagePath === file.storagePath ? null : current);
      setUploads((items) => items?.filter(({ path }) => path !== file.storagePath) ?? null);
    });
  }

  const isProcessing = uploadBusy;
  const composerBusy = isProcessing || pending || loading;
  const isReady = attachedFile?.status === 'Ready';
  const isSendDisabled = composerBusy || Boolean(attachedFile && !isReady) || (!query.trim() && !isReady);
  function handleSend() {
    if (!busy.current && !isSendDisabled) onSubmit(query.trim(), attachedFile);
  }

    return (
      <div className="w-full bg-[#1D1D22] border-t border-[#2A2D33] p-4 select-none">
        <div className="max-w-[720px] mx-auto space-y-3">
          {/* Top bar: Subject Mode Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SubjectModeSelector value={subject} onChange={setSubject} />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              Explanation mode
              <select value={preference} onChange={(event) => setPreference(event.target.value)} disabled={composerBusy}
                className="rounded border border-white/15 bg-[#1D1D22] px-2 py-1 text-xs text-[#FDFDFD]">
                {Object.entries(EXPLANATION_PREFERENCES).map(([value, label]) =>
                  <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-300">
            <p>Document scope · {attachedFile
              ? isReady ? `Selected document: ${attachedFile.name}` : 'Waiting for selected document'
              : roomScope ? 'Room collection' : 'Personal collection'}</p>
            {pending && <p role="status">Preparing study response…</p>}
          </div>

          <p className="text-xs text-slate-400">
            PDF or UTF-8 text up to 10 MiB, {MAX_PAGES} PDF pages, {MAX_CHARACTERS.toLocaleString('en-US')} characters
            and {MAX_CHUNKS} chunks. Scanned pages require OCR.
          </p>
          <button type="button" disabled={composerBusy} onClick={() => void checkUploads()}
            className="text-xs text-[#e48e7d]">Check unfinished uploads</button>
          {recoveryError && <p role="alert" className="text-xs text-red-300">{recoveryError}</p>}
          {uploads?.length === 0 && <p role="status" className="text-xs text-slate-400">No unfinished uploads.</p>}
          {uploads?.map(({ path, mime, title, status, room_id: roomId }) => {
            const file = { storagePath: path, type: mime, name: title, roomId };
            return <div key={path} className="flex flex-wrap gap-2 text-xs">
              <span>{title} · {status}</span>
              <button type="button" disabled={composerBusy} className="text-[#e48e7d]" onClick={() => {
                void runUpload(async () => {
                  setAttachedFile({ ...file, status: 'Processing...' });
                  await processFile(file);
                });
              }}>Index upload</button>
              <button type="button" disabled={composerBusy} className="text-[#e48e7d]"
                onClick={() => void removeUpload(file)}>Remove upload</button>
            </div>;
          })}
          {/* Textarea container card */}
          <div className="relative border border-[#2A2D33] bg-[#0D0F12]/40 rounded-xl overflow-hidden focus-within:border-[#B36357] focus-within:ring-1 focus-within:ring-[#B36357]/20 transition duration-150 flex flex-col">
            {/* File Attachment Preview Bar */}
            {attachedFile && (
              <div className="flex items-center justify-between mx-3 mt-3 px-3 py-2 bg-[#1D1D22] border border-[#2A2D33] rounded-lg animate-in slide-in-from-top-1 duration-150">
                <div className="flex items-center gap-3 min-w-0">
                  {isProcessing && (
                    <Loader2 className="h-4.5 w-4.5 text-[#B36357] animate-spin shrink-0" />
                  )}
                  {attachedFile.status === 'Ready' && (
                    <Check className="h-4.5 w-4.5 text-green-500 shrink-0" />
                  )}
                  {attachedFile.status === 'error' && (
                    <AlertTriangle className="h-4.5 w-4.5 text-[#C15B4E] shrink-0" />
                  )}
                  {!isProcessing && attachedFile.status !== 'Ready' && attachedFile.status !== 'error' && (
                    <File className="h-4 w-4 text-[#B36357] shrink-0" />
                  )}

                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#FDFDFD] truncate max-w-[200px] sm:max-w-md">
                      {attachedFile.name}
                    </p>
                    <p role={attachedFile.status === 'error' ? 'alert' : 'status'} className="text-[9px] text-[#737171] font-medium">
                      {attachedFile.status === 'Uploading...' && 'Uploading...'}
                      {attachedFile.status === 'Processing...' && 'Processing...'}
                      {attachedFile.status === 'Ready' && 'Ready'}
                      {attachedFile.status === 'error' && (attachedFile.error || 'Failed to process document')}
                      {!attachedFile.status && `${attachedFile.size} · PDF Document`}
                    </p>
                  </div>
                </div>
                {attachedFile.status === 'error' && attachedFile.storagePath && (
                  <button type="button" disabled={composerBusy} className="px-2 text-xs text-[#e48e7d]"
                    onClick={() => void runUpload(() => processFile(attachedFile))}>Retry indexing</button>
                )}
                <button
                  onClick={() => void removeUpload(attachedFile)}
                  disabled={composerBusy}
                  type="button"
                  className="p-1 rounded-full text-[#737171] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/40 transition"
                  title={isReady ? "Detach file" : "Remove uploaded file"}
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
              title="Attach PDF or UTF-8 text"
              aria-label="Attach file"
              disabled={composerBusy}
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              disabled={composerBusy}
              onChange={handleFileChange}
              accept="application/pdf,text/plain"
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
