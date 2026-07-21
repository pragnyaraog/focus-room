"use client";

import React from 'react';
import EventPill from './EventPill';
import EventDetailPopover from './EventDetailPopover';

export default function CalendarDayCell({
  date,
  isCurrentMonth,
  isSelected,
  isToday,
  dayEvents = [],
  onSelect,
  onEditEvent,
  onDeleteEvent
}) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(date);
    }
  };

  const visibleEvents = dayEvents.slice(0, 2);
  const overflowCount = dayEvents.length - visibleEvents.length;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(date)}
      onKeyDown={handleKeyDown}
      className={`min-h-[100px] md:min-h-[120px] bg-[#1D1D22] border border-[#2A2D33]/40 p-2 flex flex-col justify-between transition-all duration-150 outline-none select-none cursor-pointer
        ${isSelected ? 'ring-1 ring-[#B36357] z-10' : 'hover:bg-[#D98B7D]/5'}
        ${!isCurrentMonth ? 'opacity-40' : ''}`}
    >
      {/* Day number row */}
      <div className="flex justify-between items-start">
        <span
          className={`text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full
            ${isToday 
              ? 'bg-[#B36357] text-[#0D0F12] font-black' 
              : 'text-[#FDFDFD]'}`}
        >
          {date.getDate()}
        </span>
      </div>

      {/* Events stack */}
      <div className="flex-1 flex flex-col gap-1 mt-2 justify-start overflow-hidden">
        {visibleEvents.map((event) => (
          <EventDetailPopover
            key={event.id}
            event={event}
            onEdit={onEditEvent}
            onDelete={onDeleteEvent}
          >
            <div>
              <EventPill event={event} />
            </div>
          </EventDetailPopover>
        ))}

        {/* Overflow indicator */}
        {overflowCount > 0 && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onSelect(date); // Clicking overflow selects the day, allowing side sidebar or detailed list view
            }}
            className="text-[9px] font-semibold text-[#737171] hover:text-[#9E9B9A] transition-colors mt-0.5 self-start px-1"
          >
            +{overflowCount} more
          </div>
        )}
      </div>
    </div>
  );
}
