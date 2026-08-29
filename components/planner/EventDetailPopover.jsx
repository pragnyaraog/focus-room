"use client";

import React, { useState } from 'react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import EventTypeBadge from './EventTypeBadge';
import { Clock, Calendar, Edit2, Trash2, Sparkles } from 'lucide-react';
import DeleteConfirm from './DeleteConfirm';

export default function EventDetailPopover({
  event,
  onEdit,
  onDelete,
  children
}) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Format date nicely
  const formatDate = (dateInput) => {
    if (!dateInput) return '';
    const dateObj = new Date(dateInput);
    return dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const isAISuggested = event.type === 'ai';

  return (
    <Popover>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      
      <PopoverContent align="center" className="w-72">
        <div className="space-y-3.5 text-left">
          {/* Header Badge */}
          <div className="flex justify-between items-start gap-2">
            <EventTypeBadge type={event.type} />
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(event);
                }}
                className="p-1 rounded hover:bg-white/[0.04] text-[#9E9B9A] hover:text-[#FDFDFD] transition-colors outline-none"
                title="Edit Event"
                aria-label="Edit Event"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDeleteConfirm(true);
                }}
                className="p-1 rounded hover:bg-red-500/10 text-[#737171] hover:text-red-400 transition-colors outline-none"
                title="Delete Event"
                aria-label="Delete Event"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Title */}
          <h4 className="text-sm font-semibold text-[#FDFDFD] leading-snug break-words">
            {event.title}
          </h4>

          {/* Time & Date */}
          <div className="space-y-1.5 text-xs text-[#9E9B9A]">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#737171] shrink-0" />
              <span>{formatDate(event.date)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#737171] shrink-0" />
              <span>
                {event.startTime || '09:00'} - {event.endTime || '10:00'}
              </span>
            </div>
          </div>

          {/* Description */}
          {event.description && (
            <p className="text-[11px] text-[#9E9B9A] bg-[#0D0F12] border border-[#2A2D33]/60 p-2.5 rounded-lg leading-relaxed max-h-24 overflow-y-auto">
              {event.description}
            </p>
          )}

          {/* AI Info Card */}
          {isAISuggested && (
            <div className="flex gap-2 bg-[#8B5CF6]/5 border border-[#8B5CF6]/20 p-2.5 rounded-lg">
              <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6] shrink-0 mt-0.5" />
              <div className="text-[10px] leading-relaxed">
                <span className="font-semibold text-[#8B5CF6] block">AI Recommendation</span>
                <span className="text-[#9E9B9A]">{event.aiReason || 'Suggested based on recent performance logs.'}</span>
              </div>
            </div>
          )}
        </div>

        {/* Delete Confirmation Modal nested logic */}
        {showDeleteConfirm && (
          <DeleteConfirm
            open={showDeleteConfirm}
            onOpenChange={setShowDeleteConfirm}
            type="event"
            onConfirm={() => onDelete(event.id)}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
