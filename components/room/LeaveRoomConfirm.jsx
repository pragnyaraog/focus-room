'use client';
import React from 'react';
import { LogOut } from 'lucide-react';
import {
  Dialog, DialogHeader, DialogTitle, DialogDescription, DialogContent, DialogFooter
} from '../ui/dialog';
import { Button } from '../ui/button';

export default function LeaveRoomConfirm({ open, onOpenChange, onLeave }) {
  const handleLeave = () => {
    console.log('[LeaveRoom] User left the study room session.');
    onOpenChange(false);
    onLeave?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Leave this study room?</DialogTitle>
        <DialogDescription>
          You can rejoin anytime before the session ends. Your progress and chat history will be saved.
        </DialogDescription>
      </DialogHeader>

      <DialogContent>
        {/* Subtle warning surface */}
        <div className="mt-2 px-3 py-2.5 bg-red-500/5 border border-red-500/10 rounded-[10px]">
          <p className="text-[11px] text-[#9E9B9A]">
            The session will continue without you. Other participants won't be notified.
          </p>
        </div>
      </DialogContent>

      <DialogFooter>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          Stay in room
        </Button>
        <button
          onClick={handleLeave}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500/15 border border-red-500/25 text-red-400 hover:bg-red-500/25 hover:border-red-500/40 text-xs font-semibold transition-all duration-150"
        >
          <LogOut className="w-3.5 h-3.5" />
          Leave Room
        </button>
      </DialogFooter>
    </Dialog>
  );
}
