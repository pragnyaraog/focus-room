"use client";

import React from 'react';
import CalendarDayCell from './CalendarDayCell';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarMonthGrid({
  currentDate,
  selectedDate,
  onSelectDate,
  events = [],
  onEditEvent,
  onDeleteEvent
}) {
  const activeDate = currentDate instanceof Date && !isNaN(currentDate.getTime()) ? currentDate : new Date();
  const year = activeDate.getFullYear();
  const month = activeDate.getMonth();

  // First day of month
  const firstDayOfMonth = new Date(year, month, 1);
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 (Sun) to 6 (Sat)

  // Start date of the grid
  const gridStartDate = new Date(firstDayOfMonth);
  gridStartDate.setDate(gridStartDate.getDate() - startDayOfWeek);

  // Generate 42 cells (6 rows of 7 days)
  const cells = [];
  const today = new Date();

  for (let i = 0; i < 42; i++) {
    const date = new Date(gridStartDate);
    date.setDate(date.getDate() + i);
    cells.push(date);
  }

  // Filter events for a specific day
  const getEventsForDay = (date) => {
    if (!Array.isArray(events)) return [];
    return events.filter(event => {
      if (!event || !event.date) return false;
      const eventDate = new Date(event.date);
      if (isNaN(eventDate.getTime())) return false;
      return (
        eventDate.getDate() === date.getDate() &&
        eventDate.getMonth() === date.getMonth() &&
        eventDate.getFullYear() === date.getFullYear()
      );
    });
  };

  const isSameDay = (dateA, dateB) => {
    if (!dateA || !dateB) return false;
    return (
      dateA.getDate() === dateB.getDate() &&
      dateA.getMonth() === dateB.getMonth() &&
      dateA.getFullYear() === dateB.getFullYear()
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Weekday headers */}
      <div className="grid grid-cols-7 border-b border-[#2A2D33]/40 bg-[#1D1D22]/40 rounded-t-xl shrink-0">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-2.5 text-center text-[10px] font-bold text-[#737171] uppercase tracking-wider select-none"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Days grid */}
      <div className="flex-1 grid grid-cols-7 bg-[#0D0F12] gap-[1px] border border-[#2A2D33]/40 border-t-0 rounded-b-xl overflow-hidden">
        {cells.map((date, idx) => {
          const isCurrentMonth = date.getMonth() === month;
          const isTodayCell = isSameDay(date, today);
          const isSelectedCell = selectedDate ? isSameDay(date, selectedDate) : false;
          const dayEvents = getEventsForDay(date);

          return (
            <CalendarDayCell
              key={idx}
              date={date}
              isCurrentMonth={isCurrentMonth}
              isToday={isTodayCell}
              isSelected={isSelectedCell}
              dayEvents={dayEvents}
              onSelect={onSelectDate}
              onEditEvent={onEditEvent}
              onDeleteEvent={onDeleteEvent}
            />
          );
        })}
      </div>
    </div>
  );
}
