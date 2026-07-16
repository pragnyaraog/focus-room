'use client';
import React, { useState } from 'react';
import { Link2, Check, Copy } from 'lucide-react';
import {
  Dialog, DialogHeader, DialogTitle, DialogDescription, DialogContent, DialogFooter
} from '../ui/dialog';
import { Button } from '../ui/button';

export default function InviteModal({ open, onOpenChange }) {
  const [copied, setCopied] = useState(false);
  const mockLink = 'studyroom.app/join/abc123';

  const handleCopy = () => {
    navigator.clipboard.writeText(mockLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Invite to this room</DialogTitle>
        <DialogDescription>
          Share this link with anyone you want to invite to the session.
        </DialogDescription>
      </DialogHeader>

      <DialogContent>
        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-[#0D0F12] border border-[#2A2D33] rounded-[10px]">
            <Link2 className="w-3.5 h-3.5 text-[#737171] shrink-0" />
            <span className="text-xs text-[#9E9B9A] font-mono truncate flex-1 select-all">
              {mockLink}
            </span>
          </div>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-[10px] border text-xs font-semibold transition-all duration-150 shrink-0 ${
              copied
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-[#1D1D22] border-[#2A2D33] text-[#9E9B9A] hover:border-[#B36357]/40 hover:text-[#FDFDFD]'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </DialogContent>

      <DialogFooter>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
