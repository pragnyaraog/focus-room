"use client";

import React from 'react';
import TaskRow from './TaskRow';
import EmptyTasksState from './EmptyTasksState';

export default function TaskList({
  tasks = [],
  filter = 'today',
  onToggleComplete,
  onEdit,
  onDelete
}) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  const isValidDate = (d) => d instanceof Date && !isNaN(d.getTime());

  const isToday = (dateInput) => {
    if (!dateInput) return false;
    const d = new Date(dateInput);
    if (!isValidDate(d)) return false;
    const today = new Date();
    return (
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear()
    );
  };

  const isFuture = (dateInput) => {
    if (!dateInput) return false;
    const d = new Date(dateInput);
    if (!isValidDate(d)) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(d);
    checkDate.setHours(0, 0, 0, 0);
    return checkDate.getTime() > today.getTime();
  };

  const isOverdue = (dateInput) => {
    if (!dateInput) return false;
    const d = new Date(dateInput);
    if (!isValidDate(d)) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(d);
    checkDate.setHours(0, 0, 0, 0);
    return checkDate.getTime() < today.getTime();
  };

  // Filter logic: show tasks matching date criteria, sorted with incomplete first, completed at bottom
  const filteredTasks = (() => {
    let list = safeTasks;
    if (filter === 'today') {
      list = safeTasks.filter(t => 
        t && (isToday(t.dueDate) || isOverdue(t.dueDate) || !t.dueDate)
      );
    } else if (filter === 'upcoming') {
      list = safeTasks.filter(t => t && isFuture(t.dueDate));
    }
    // Sort: incomplete tasks first, completed tasks at the bottom
    return [...list].sort((a, b) => {
      if (!a || !b) return 0;
      if (Boolean(a.completed) === Boolean(b.completed)) return 0;
      return a.completed ? 1 : -1;
    });
  })();

  if (filteredTasks.length === 0) {
    return <EmptyTasksState filter={filter} />;
  }

  return (
    <div className="space-y-2">
      {filteredTasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          onToggleComplete={onToggleComplete}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
