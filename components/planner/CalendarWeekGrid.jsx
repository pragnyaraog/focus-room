"use client";

import React from 'react';
import CalendarDayCell from './CalendarDayCell';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarWeekGrid({
  currentDate,
  selectedDate,
  onSelectDate,
  events = [],
  onEditEvent,
  onDeleteEvent
}) {
  const activeDate = currentDate instanceof Date && !isNaN(currentDate.getTime()) ? currentDate : new Date();
  const currentDayOfWeek = activeDate.getDay();

  // Find Sunday of the current week
  const weekStartDate = new Date(activeDate);
  weekStartDate.setDate(weekStartDate.getDate() - currentDayOfWeek);

  // Generate 7 days
  const cells = [];
  const today = new Date();

  for (let i = 0; i < 7; i++) {
    const date = new Date(weekStartDate);
    date.setDate(date.getDate() + i);
    cells.push(date);
  }

  // Filter events for a day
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
        {WEEKDAYS.map((day, idx) => {
          const cellDate = cells[idx];
          const isTodayHeader = cellDate ? isSameDay(cellDate, today) : false;

          return (
            <div
              key={day}
              className={`py-2.5 text-center flex flex-col items-center justify-center select-none`}
            >
              <span className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">
                {day}
              </span>
              {cellDate && (
                <span className={`text-[10px] font-semibold mt-0.5 w-4 h-4 flex items-center justify-center rounded-full ${
                  isTodayHeader ? 'bg-[#B36357] text-[#0D0F12]' : 'text-[#9E9B9A]'
                }`}>
                  {cellDate.getDate()}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Week day cells grid */}
      <div className="flex-1 grid grid-cols-7 bg-[#0D0F12] gap-[1px] border border-[#2A2D33]/40 border-t-0 rounded-b-xl overflow-hidden min-h-[300px] md:min-h-[400px]">
        {cells.map((date, idx) => {
          const isTodayCell = isSameDay(date, today);
          const isSelectedCell = selectedDate ? isSameDay(date, selectedDate) : false;
          const dayEvents = getEventsForDay(date);

          return (
            <div key={idx} className="h-full">
              <CalendarDayCell
                date={date}
                isCurrentMonth={true}
                isToday={isTodayCell}
                isSelected={isSelectedCell}
                dayEvents={dayEvents}
                onSelect={onSelectDate}
                onEditEvent={onEditEvent}
                onDeleteEvent={onDeleteEvent}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
