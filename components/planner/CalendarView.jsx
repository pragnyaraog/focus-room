"use client";

import React from 'react';
import CalendarMonthGrid from './CalendarMonthGrid';
import CalendarWeekGrid from './CalendarWeekGrid';

export default function CalendarView({
  viewMode = 'month',
  currentDate,
  selectedDate,
  onSelectDate,
  events = [],
  onEditEvent,
  onDeleteEvent
}) {
  if (viewMode === 'week') {
    return (
      <CalendarWeekGrid
        currentDate={currentDate}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        events={events}
        onEditEvent={onEditEvent}
        onDeleteEvent={onDeleteEvent}
      />
    );
  }

  return (
    <CalendarMonthGrid
      currentDate={currentDate}
      selectedDate={selectedDate}
      onSelectDate={onSelectDate}
      events={events}
      onEditEvent={onEditEvent}
      onDeleteEvent={onDeleteEvent}
    />
  );
}
