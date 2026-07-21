"use client";

import React, { useState } from 'react';
import TaskQuickAdd from './TaskQuickAdd';
import TaskList from './TaskList';
import CreateTaskModal from './CreateTaskModal';

export default function TaskSidebar({
  tasks = [],
  onAddTask,
  onUpdateTask,
  onToggleTaskComplete,
  onDeleteTask
}) {
  const [filter, setFilter] = useState('today'); // 'today' | 'upcoming' | 'all'
  const [showFullModal, setShowFullModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const completedCount = tasks.filter(t => t.completed).length;
  const totalCount = tasks.length;
  const progressPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const handleQuickAdd = (title) => {
    const newTask = {
      id: `task-${Date.now()}`,
      title,
      priority: 'medium',
      dueDate: new Date(), // default to today
      subject: 'General',
      completed: false
    };
    onAddTask(newTask);
  };

  const handleSaveFullTask = (taskData) => {
    if (editingTask) {
      onUpdateTask(taskData);
      setEditingTask(null);
    } else {
      onAddTask(taskData);
    }
  };

  const handleEditClick = (task) => {
    setEditingTask(task);
    setShowFullModal(true);
  };

  return (
    <div className="w-full lg:w-[340px] bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-5 flex flex-col space-y-4 shrink-0 lg:sticky lg:top-6 self-start max-h-[calc(100vh-48px)] overflow-y-auto custom-scrollbar">
      
      {/* Header Info */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#FDFDFD]">To-Do List</h3>
          <span className="text-[10px] text-[#737171] font-semibold">
            {completedCount} of {totalCount} done
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1 bg-[#0D0F12] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#B36357] transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Filter segment toggle pills */}
        <div className="flex bg-[#0D0F12] border border-[#2A2D33]/60 rounded-lg p-0.5 w-full">
          {['today', 'upcoming', 'all'].map((opt) => {
            const isActive = filter === opt;
            return (
              <button
                key={opt}
                onClick={() => setFilter(opt)}
                className={`flex-1 py-1 rounded-md text-[10px] font-bold capitalize transition-colors outline-none
                  ${isActive
                    ? 'bg-[#B36357] text-[#0D0F12]'
                    : 'text-[#737171] hover:text-[#9E9B9A]'
                  }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Add Bar */}
      <TaskQuickAdd
        onQuickAdd={handleQuickAdd}
        onOpenFullModal={() => {
          setEditingTask(null);
          setShowFullModal(true);
        }}
      />

      {/* Task List items */}
      <div className="flex-1 overflow-y-auto max-h-[400px] lg:max-h-none space-y-2 pr-1 custom-scrollbar">
        <TaskList
          tasks={tasks}
          filter={filter}
          onToggleComplete={onToggleTaskComplete}
          onEdit={handleEditClick}
          onDelete={onDeleteTask}
        />
      </div>

      {/* Create / Edit Form Modal */}
      {showFullModal && (
        <CreateTaskModal
          open={showFullModal}
          onOpenChange={(isOpen) => {
            setShowFullModal(isOpen);
            if (!isOpen) setEditingTask(null);
          }}
          existingTask={editingTask}
          onSave={handleSaveFullTask}
        />
      )}
    </div>
  );
}
