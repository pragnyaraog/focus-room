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
  const isToday = (dateInput) => {
    if (!dateInput) return false;
    const d = new Date(dateInput);
    const today = new Date();
    return (
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear()
    );
  };

  const isFuture = (dateInput) => {
    if (!dateInput) return false;
    const d = new Date(dateInput).setHours(0, 0, 0, 0);
    const today = new Date().setHours(0, 0, 0, 0);
    return d > today;
  };

  const isOverdue = (dateInput) => {
    if (!dateInput) return false;
    const d = new Date(dateInput).setHours(0, 0, 0, 0);
    const today = new Date().setHours(0, 0, 0, 0);
    return d < today;
  };

  // Filter logic
  const filteredTasks = (() => {
    if (filter === 'today') {
      // Include incomplete tasks due today, overdue, or with no due date
      return tasks.filter(t => 
        !t.completed && (isToday(t.dueDate) || isOverdue(t.dueDate) || !t.dueDate)
      );
    }
    if (filter === 'upcoming') {
      // Include incomplete tasks due in the future
      return tasks.filter(t => !t.completed && isFuture(t.dueDate));
    }
    // 'all': Show all tasks, sorted: incomplete first, then completed.
    return [...tasks].sort((a, b) => {
      if (a.completed === b.completed) return 0;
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
