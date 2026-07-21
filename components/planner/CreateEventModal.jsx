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

const eventTypes = [
  { id: 'room', label: 'Study Room', color: '#22C55E' },
  { id: 'exam', label: 'Exam/Deadline', color: '#D9A441' },
  { id: 'personal', label: 'Personal/Reminder', color: '#6B7280' }
];

export default function CreateEventModal({
  open,
  onOpenChange,
  existingEvent,
  onSave,
  defaultDate
}) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [type, setType] = useState('room');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (existingEvent) {
      setTitle(existingEvent.title || '');
      // Format existing date to YYYY-MM-DD
      const dateObj = new Date(existingEvent.date);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      setDate(`${yyyy}-${mm}-${dd}`);
      setStartTime(existingEvent.startTime || '09:00');
      setEndTime(existingEvent.endTime || '10:00');
      setType(existingEvent.type || 'room');
      setDescription(existingEvent.description || '');
    } else {
      setTitle('');
      if (defaultDate) {
        const yyyy = defaultDate.getFullYear();
        const mm = String(defaultDate.getMonth() + 1).padStart(2, '0');
        const dd = String(defaultDate.getDate()).padStart(2, '0');
        setDate(`${yyyy}-${mm}-${dd}`);
      } else {
        setDate('');
      }
      setStartTime('09:00');
      setEndTime('10:00');
      setType('room');
      setDescription('');
    }
  }, [existingEvent, defaultDate, open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !date) return;

    const eventData = {
      id: existingEvent?.id || `event-${Date.now()}`,
      title,
      // Parse YYYY-MM-DD back to a native date or string
      date: new Date(date + 'T00:00:00'),
      startTime,
      endTime,
      type,
      description
    };

    onSave(eventData);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>{existingEvent ? 'Edit Event' : 'Create New Event'}</DialogTitle>
        <DialogDescription>
          Schedule your study sessions, set exam deadlines, or create reminders.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 my-2 text-left">
        {/* Title */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">Event Title</label>
          <input
            type="text"
            required
            placeholder="e.g. Organic Chemistry Review"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors"
          />
        </div>

        {/* Date */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">Date</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors appearance-none"
            style={{ colorScheme: 'dark' }}
          />
        </div>

        {/* Start / End Time */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">Start Time</label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] focus:outline-none focus:border-[#B36357] transition-colors"
              style={{ colorScheme: 'dark' }}
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">End Time</label>
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] focus:outline-none focus:border-[#B36357] transition-colors"
              style={{ colorScheme: 'dark' }}
            />
          </div>
        </div>

        {/* Event Type selector chips */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider block">Event Category</label>
          <div className="flex gap-2 flex-wrap">
            {eventTypes.map((t) => {
              const isSelected = type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-150 outline-none
                    ${isSelected
                      ? 'bg-[#B36357]/10 border-[#B36357] text-[#FDFDFD]'
                      : 'bg-[#1D1D22] border-[#2A2D33] text-[#9E9B9A] hover:border-white/[0.1] hover:text-[#FDFDFD]'
                    }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">Description (Optional)</label>
          <textarea
            rows={2}
            placeholder="Add notes, link details, or locations..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors resize-none"
          />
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
            Save Event
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
