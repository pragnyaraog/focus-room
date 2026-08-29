"use client";

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Mail, Plus, X, Copy, Check, Link } from 'lucide-react';

export default function ShareNoteModal({
  open,
  onOpenChange,
  note,
  onUpdateCollaborators
}) {
  const [emailInput, setEmailInput] = useState('');
  const [collaborators, setCollaborators] = useState(note?.collaborators || []);
  const [isCopied, setIsCopied] = useState(false);
  const [linkAccess, setLinkAccess] = useState(false);

  const handleAdd = () => {
    if (!emailInput.trim()) return;
    const isEmail = emailInput.includes('@');
    const newCollab = {
      name: isEmail ? emailInput.split('@')[0] : emailInput,
      email: isEmail ? emailInput : `${emailInput}@studyroom.ai`,
      avatar: `https://images.unsplash.com/photo-${1500000000000 + Math.floor(Math.random() * 999999)}?auto=format&fit=crop&w=64&q=80`
    };
    const updated = [...collaborators, newCollab];
    setCollaborators(updated);
    setEmailInput('');
    onUpdateCollaborators?.(note.id, updated);
  };

  const handleRemove = (emailToRemove) => {
    const updated = collaborators.filter(c => c.email !== emailToRemove);
    setCollaborators(updated);
    onUpdateCollaborators?.(note.id, updated);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(`https://studyroom.ai/notes/share/${note?.id || 'demo'}`);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1500);
  };

  const handleDone = () => {
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Share this note</DialogTitle>
        <DialogDescription>
          Invite other students to collaborate on "{note?.title || 'this note'}" or share a view link.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 my-2 text-left">
        {/* Collaborators invite row */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#737171]" />
            <input
              type="text"
              placeholder="Enter name or email..."
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors"
            />
          </div>
          <Button
            onClick={handleAdd}
            className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold text-xs px-3 h-8.5 rounded-lg flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </Button>
        </div>

        {/* Collaborator chips */}
        {collaborators.length > 0 && (
          <div className="flex flex-wrap gap-1.5 p-2 bg-[#0D0F12] border border-[#2A2D33] rounded-lg max-h-24 overflow-y-auto">
            {collaborators.map((c) => (
              <div
                key={c.email}
                className="flex items-center gap-1.5 bg-[#1D1D22] border border-[#2A2D33] pl-1.5 pr-1 py-0.5 rounded-md text-[10px] text-[#FDFDFD]"
              >
                <img
                  src={c.avatar}
                  alt={c.name}
                  className="w-3.5 h-3.5 rounded-full object-cover"
                />
                <span className="max-w-[100px] truncate">{c.name}</span>
                <button
                  onClick={() => handleRemove(c.email)}
                  className="p-0.5 rounded hover:bg-white/[0.06] text-[#737171] hover:text-white transition-colors"
                  aria-label={`Remove ${c.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="border-t border-[#2A2D33]/40 my-3" />

        {/* Link toggle */}
        <div className="flex items-center justify-between py-1">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-[#FDFDFD]">Anyone with the link can view</span>
            <span className="text-[10px] text-[#737171]">Grant read-only access to anyone who has this link.</span>
          </div>
          <button
            onClick={() => setLinkAccess(!linkAccess)}
            className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-150 focus:outline-none ${
              linkAccess ? 'bg-[#22C55E]' : 'bg-[#2A2D33]'
            }`}
            aria-label="Toggle link access"
          >
            <div
              className={`w-4 h-4 rounded-full bg-white shadow-md transform transition-transform duration-150 ${
                linkAccess ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Copy Link Input */}
        {linkAccess && (
          <div className="flex items-center gap-1.5 bg-[#0D0F12] border border-[#2A2D33] p-1 rounded-lg">
            <Link className="w-3.5 h-3.5 text-[#737171] ml-2 shrink-0" />
            <input
              type="text"
              readOnly
              value={`https://studyroom.ai/notes/share/${note?.id || 'demo'}`}
              className="bg-transparent border-0 text-[10px] text-[#9E9B9A] focus:outline-none select-all flex-1 py-1 px-1.5"
            />
            <Button
              onClick={handleCopy}
              className="bg-[#1D1D22] border border-[#2A2D33] text-[#FDFDFD] hover:bg-white/[0.04] p-1.5 h-7 w-7 rounded-md shrink-0 flex items-center justify-center transition-colors"
              title="Copy share link"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
            </Button>
          </div>
        )}
      </div>

      <DialogFooter>
        <Button
          onClick={handleDone}
          className="w-full sm:w-auto bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold text-xs h-9 px-6 rounded-lg border-0 shadow-sm transition-all duration-150 active:scale-[0.98]"
        >
          Done
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
