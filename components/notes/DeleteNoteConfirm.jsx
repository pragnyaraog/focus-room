"use client";

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function DeleteNoteConfirm({
  open,
  onOpenChange,
  onConfirm
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Delete this note?</DialogTitle>
        <DialogDescription>
          This action cannot be undone. This note will be permanently deleted.
        </DialogDescription>
      </DialogHeader>
      <DialogContent className="hidden" /> {/* standard structure compatibility */}
      <DialogFooter>
        <Button
          variant="ghost"
          onClick={() => onOpenChange(false)}
          className="text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]"
        >
          Cancel
        </Button>
        <Button
          onClick={() => {
            onConfirm();
            onOpenChange(false);
          }}
          className="bg-[#C15B4E] hover:bg-[#d46a5d] text-white border-0 font-semibold active:scale-[0.98] transition-transform"
        >
          Delete
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
