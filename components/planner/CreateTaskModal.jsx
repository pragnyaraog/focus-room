"use client";

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function CreateTaskModal({
  open,
  onOpenChange,
  existingTask,
  onSave
}) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [subject, setSubject] = useState('General');

  useEffect(() => {
    if (existingTask) {
      setTitle(existingTask.title || '');
      setPriority(existingTask.priority || 'medium');
      if (existingTask.dueDate) {
        const dateObj = new Date(existingTask.dueDate);
        const yyyy = dateObj.getFullYear();
        const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
        const dd = String(dateObj.getDate()).padStart(2, '0');
        setDueDate(`${yyyy}-${mm}-${dd}`);
      } else {
        setDueDate('');
      }
      setSubject(existingTask.subject || 'General');
    } else {
      setTitle('');
      setPriority('medium');
      setDueDate('');
      setSubject('General');
    }
  }, [existingTask, open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const taskData = {
      id: existingTask?.id || `task-${Date.now()}`,
      title: title.trim(),
      priority,
      dueDate: dueDate ? new Date(dueDate + 'T00:00:00') : null,
      subject,
      completed: existingTask ? existingTask.completed : false
    };

    onSave(taskData);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>{existingTask ? 'Edit Task' : 'Create New Task'}</DialogTitle>
        <DialogDescription>
          Add tasks to your study planner checklist to stay on track.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 my-2 text-left">
        {/* Title */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">Task Title</label>
          <input
            type="text"
            required
            placeholder="e.g. Read Physics Rotational Mechanics Chapter 3"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors"
          />
        </div>

        {/* Due Date */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">Due Date (Optional)</label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] focus:outline-none focus:border-[#B36357] transition-colors"
            style={{ colorScheme: 'dark' }}
          />
        </div>

        {/* Subject tag */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">Subject</label>
          <input
            type="text"
            placeholder="e.g. Physics, Chemistry, CS"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors"
          />
        </div>

        {/* Priority select */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider block">Priority Level</label>
          <div className="flex gap-2">
            {['low', 'medium', 'high'].map((p) => {
              const isSelected = priority === p;
              const colorMap = {
                high: 'text-[#C15B4E] border-[#C15B4E]/30 bg-[#C15B4E]/5',
                medium: 'text-[#D9A441] border-[#D9A441]/30 bg-[#D9A441]/5',
                low: 'text-[#9E9B9A] border-[#6B7280]/20 bg-[#6B7280]/5'
              };
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-150 outline-none capitalize
                    ${isSelected
                      ? `${colorMap[p]} ring-1 ring-offset-0 ring-[#B36357]/20`
                      : 'bg-[#1D1D22] border-[#2A2D33] text-[#737171] hover:text-[#9E9B9A]'
                    }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold text-xs h-9 px-5 rounded-lg border-0 shadow-sm active:scale-[0.98] transition-transform"
          >
            Save Task
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
