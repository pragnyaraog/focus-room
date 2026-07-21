"use client";

import React, { useState } from 'react';
import { Check, Trash2, Calendar } from 'lucide-react';
import PriorityBadge from './PriorityBadge';
import DeleteConfirm from './DeleteConfirm';

export default function TaskRow({
  task,
  onToggleComplete,
  onEdit,
  onDelete
}) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleRowClick = () => {
    onEdit?.(task);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleRowClick();
    }
  };

  // Determine if overdue
  const isOverdue = (() => {
    if (!task.dueDate || task.completed) return false;
    const due = new Date(task.dueDate).setHours(0, 0, 0, 0);
    const today = new Date().setHours(0, 0, 0, 0);
    return due < today;
  })();

  const formatDueDate = (dateInput) => {
    if (!dateInput) return '';
    const dateObj = new Date(dateInput);
    return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleRowClick}
      onKeyDown={handleKeyDown}
      className={`group flex items-center justify-between p-3 bg-[#1D1D22] border border-[#2A2D33]/60 rounded-xl hover:border-[#B36357]/40 transition-all duration-150 outline-none select-none cursor-pointer focus-visible:ring-1 focus-visible:ring-[#B36357]
        ${task.completed ? 'opacity-65' : ''}`}
    >
      {/* Checkbox & Details */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Circular Checkbox Button */}
        <div onClick={(e) => e.stopPropagation()} className="shrink-0">
          <button
            type="button"
            onClick={() => onToggleComplete(task.id)}
            className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]
              ${task.completed
                ? 'bg-[#22C55E] border-[#22C55E] text-[#0D0F12]'
                : 'border-[#2A2D33] hover:border-[#B36357]'
              }`}
            aria-label={task.completed ? "Mark task incomplete" : "Mark task complete"}
          >
            {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
          </button>
        </div>

        {/* Task Title & Tags */}
        <div className="flex flex-col min-w-0">
          <span className={`text-xs font-semibold text-[#FDFDFD] truncate leading-tight transition-all duration-150
            ${task.completed ? 'line-through text-[#737171]' : 'group-hover:text-white'}`}>
            {task.title}
          </span>
          <div className="flex items-center gap-2 mt-1">
            {task.subject && (
              <span className="text-[9px] text-[#737171] font-medium bg-[#0D0F12] border border-[#2A2D33]/60 px-1.5 py-0.2 rounded-full">
                {task.subject}
              </span>
            )}
            
            {task.dueDate && (
              <span className={`text-[9px] font-semibold flex items-center gap-1
                ${isOverdue ? 'text-[#C15B4E]' : 'text-[#737171]'}`}>
                <Calendar className="w-2.5 h-2.5" />
                {isOverdue ? 'Overdue: ' : ''}{formatDueDate(task.dueDate)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right side: Priority & Actions */}
      <div className="flex items-center gap-2.5 shrink-0" onClick={(e) => e.stopPropagation()}>
        <PriorityBadge priority={task.priority} />
        
        {/* Delete Trigger on hover (and tabIndex accessible) */}
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          className="p-1 rounded text-[#737171] hover:text-[#C15B4E] hover:bg-[#C15B4E]/10 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 outline-none"
          title="Delete Task"
          aria-label="Delete Task"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Nested Delete Confirmation */}
      {showDeleteConfirm && (
        <DeleteConfirm
          open={showDeleteConfirm}
          onOpenChange={setShowDeleteConfirm}
          type="task"
          onConfirm={() => onDelete(task.id)}
        />
      )}
    </div>
  );
}
