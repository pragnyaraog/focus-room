"use client";

import React, { useState, useEffect } from 'react';
import Avatar from '@/components/common/Avatar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

export default function InviteModal({ student, open, onOpenChange, onSendInvite }) {
  const [message, setMessage] = useState('');

  // Update pre-filled message when the target student changes
  useEffect(() => {
    if (student) {
      setMessage(
        `Hey ${student.name.split(' ')[0]}, I saw that we're both preparing for ${
          student.exam
        } and studying similar subjects. Would you like to schedule a study session sometime soon?`
      );
    } else {
      setMessage('');
    }
  }, [student]);

  if (!student) return null;

  const handleSend = () => {
    if (!message.trim()) return;
    onSendInvite(student, message.trim());
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Send Study Invitation</DialogTitle>
        <DialogDescription>
          Customize your message to invite {student.name} to study together.
        </DialogDescription>
      </DialogHeader>

      <DialogContent className="flex flex-col items-center text-center space-y-4">
        {/* Student Avatar & Identity */}
        <div className="flex flex-col items-center space-y-2 mt-2">
          <Avatar
            name={student.name}
            colorClass={student.avatarColor}
            online={student.online}
            size="md"
          />
          <span className="font-semibold text-sm text-[#FDFDFD]">
            {student.name}
          </span>
          <span className="text-[10px] text-[#9E9B9A] uppercase tracking-wider font-semibold">
            {student.exam} Candidate
          </span>
        </div>

        {/* Text Area */}
        <div className="w-full text-left">
          <label className="block text-[10px] font-bold text-[#737171] uppercase tracking-wider mb-1.5">
            Invitation Message
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg p-3 text-xs text-[#FDFDFD] placeholder:text-[#737171] outline-none focus:border-[#B36357] focus:ring-1 focus:ring-[#B36357]/20 transition duration-150 resize-none font-medium"
            placeholder="Write a friendly message..."
          />
        </div>
      </DialogContent>

      <DialogFooter>
        <button
          onClick={() => onOpenChange(false)}
          className="px-4 py-2 rounded-lg text-xs font-semibold text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/40 transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        >
          Cancel
        </button>
        <button
          onClick={handleSend}
          disabled={!message.trim()}
          className="px-4 py-2 rounded-lg bg-[#B36357] hover:bg-[#C96C5E] disabled:opacity-50 text-[#0D0F12] text-xs font-semibold transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        >
          Send Invite
        </button>
      </DialogFooter>
    </Dialog>
  );
}
