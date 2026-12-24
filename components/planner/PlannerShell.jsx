"use client";

import React, { useState, useEffect } from 'react';
import PlannerToolbar from './PlannerToolbar';
import CalendarView from './CalendarView';
import TaskSidebar from './TaskSidebar';
import CreateEventModal from './CreateEventModal';
import Toast from '@/components/common/Toast';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getEventsForMonth, createEvent, updateEvent, deleteEvent } from '@/app/actions/calendar';
import { getTasks, createTask, updateTask, deleteTask } from '@/app/actions/tasks';
import { recordDailyActivityAction } from '@/app/actions/analytics';

export default function PlannerShell() {
  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week'
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  const triggerToast = (message) => {
    setToastMessage(message);
    setToastOpen(true);
  };

  const loadPlannerData = async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const year = currentDate instanceof Date && !isNaN(currentDate.getTime()) ? currentDate.getFullYear() : new Date().getFullYear();
      const month = currentDate instanceof Date && !isNaN(currentDate.getTime()) ? currentDate.getMonth() : new Date().getMonth();

      const [eventsRes, tasksRes] = await Promise.all([
        getEventsForMonth(year, month),
        getTasks('all')
      ]);

      if (eventsRes && eventsRes.success && Array.isArray(eventsRes.events)) {
        setEvents(eventsRes.events);
      } else {
        setEvents([]);
      }

      if (tasksRes && tasksRes.success && Array.isArray(tasksRes.tasks)) {
        setTasks(tasksRes.tasks);
      } else {
        setTasks([]);
      }
    } catch (err) {
      console.error("[PlannerShell] Error loading planner data:", err);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPlannerData();
  }, [currentDate instanceof Date ? currentDate.getFullYear() : 0, currentDate instanceof Date ? currentDate.getMonth() : 0]);

  const safeEvents = Array.isArray(events) ? events : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  // ── Calendar grid: real events + task due-date pills ──────────────────────
  const taskPillsForCalendar = safeTasks
    .filter(t => t && (t.dueDate || t.due_date) && !t.completed)
    .map(t => {
      let d = null;
      try {
        if (t.dueDate) d = new Date(t.dueDate);
        else if (t.due_date) d = new Date(t.due_date + 'T00:00:00');
      } catch (_) {}
      if (!d || isNaN(d.getTime())) return null;
      return {
        id: `task-pill-${t.id}`,
        title: `📋 ${t.title || 'Task'}`,
        date: d,
        startTime: '',
        endTime: '',
        type: t.priority === 'high' ? 'exam' : (t.priority === 'medium' ? 'room' : 'personal'),
        description: `[Task] ${t.subject || 'Study task'} — ${t.priority || 'medium'} priority`,
        isTask: true
      };
    })
    .filter(Boolean);

  const combinedEvents = [...safeEvents, ...taskPillsForCalendar];

  // ── Sidebar: real tasks + calendar events (as read-only items) ─────────────
  const eventsAsSidebarItems = safeEvents.map(e => {
    let eventDate = null;
    try {
      if (e.date) eventDate = new Date(e.date);
      else if (e.start_time) eventDate = new Date(e.start_time);
    } catch (_) {}
    return {
      id: `evt-task-${e.id}`,
      title: e.title || 'Event',
      subject: e.type === 'exam' ? 'Exam' : e.type === 'room' ? 'Study Room' : 'Event',
      priority: e.type === 'exam' ? 'high' : 'medium',
      dueDate: eventDate,
      completed: Boolean(e.completed || e.is_completed),
      isCalendarEvent: true
    };
  });

  // Real tasks first, then calendar events
  const sidebarTasks = [...safeTasks, ...eventsAsSidebarItems];

  // Calendar Period Navigations
  const handleNavigate = (direction) => {
    const nextDate = new Date(currentDate);
    if (viewMode === 'month') {
      nextDate.setMonth(nextDate.getMonth() + (direction === 'next' ? 1 : -1));
    } else {
      nextDate.setDate(nextDate.getDate() + (direction === 'next' ? 7 : -7));
    }
    setCurrentDate(nextDate);
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  // Event Operations
  const handleSaveEvent = async (eventData) => {
    const isEdit = safeEvents.some(e => e.id === eventData.id);
    if (isEdit) {
      setEvents(prev => prev.map(e => e.id === eventData.id ? { ...e, ...eventData } : e));
      const res = await updateEvent(eventData.id, eventData);
      if (res.success) {
        triggerToast('Event updated');
        if (res.event) {
          setEvents(prev => prev.map(e => e.id === eventData.id ? res.event : e));
        }
      } else {
        triggerToast('Failed to update event');
        loadPlannerData();
      }
    } else {
      const res = await createEvent(eventData);
      if (res.success) {
        triggerToast('New event created');
        if (res.event) {
          setEvents(prev => [...prev, res.event]);
        } else {
          loadPlannerData();
        }
      } else {
        triggerToast('Failed to create event');
      }
    }
    setEditingEvent(null);
  };

  const handleEditEvent = (event) => {
    setEditingEvent(event);
    setShowEventModal(true);
  };

  const handleDeleteEvent = async (id) => {
    if (typeof id === 'string' && id.startsWith('task-evt-')) {
      const realTaskId = id.replace('task-evt-', '');
      await handleDeleteTask(realTaskId);
      return;
    }
    setEvents(prev => prev.filter(e => e.id !== id));
    const res = await deleteEvent(id);
    if (res.success) {
      triggerToast('Event deleted');
    } else {
      triggerToast('Failed to delete event');
      loadPlannerData();
    }
  };

  // Task Operations
  const handleAddTask = async (taskData) => {
    const res = await createTask(taskData);
    if (res.success) {
      triggerToast('Task added');
      if (res.task) {
        setTasks(prev => [res.task, ...prev]);
      } else {
        loadPlannerData();
      }
    } else {
      triggerToast('Failed to add task');
    }
  };

  const handleUpdateTask = async (taskData) => {
    const realId = typeof taskData.id === 'string' && taskData.id.startsWith('evt-task-') 
      ? taskData.id.replace('evt-task-', '') 
      : taskData.id;

    if (typeof taskData.id === 'string' && taskData.id.startsWith('evt-task-')) {
      await updateEvent(realId, { title: taskData.title, date: taskData.dueDate });
      loadPlannerData();
      return;
    }

    setTasks(prev => prev.map(t => t.id === realId ? { ...t, ...taskData } : t));
    const res = await updateTask(realId, taskData);
    if (res.success) {
      triggerToast('Task updated');
      if (res.task) {
        setTasks(prev => prev.map(t => t.id === realId ? res.task : t));
      }
    } else {
      triggerToast('Failed to update task');
      loadPlannerData();
    }
  };

  const handleToggleTaskComplete = async (id) => {
    // If it's a calendar event item in the sidebar, toggle its completed state in events
    if (typeof id === 'string' && id.startsWith('evt-task-')) {
      const realEventId = id.replace('evt-task-', '');
      setEvents(prev => prev.map(e => String(e.id) === String(realEventId) ? { ...e, completed: !e.completed } : e));
      triggerToast('Event marked completed');
      return;
    }

    // Toggle real task completion state immediately in state
    setTasks(prev => prev.map(t => {
      if (String(t.id) === String(id)) {
        return { ...t, completed: !t.completed };
      }
      return t;
    }));

    const targetTask = tasks.find(t => String(t.id) === String(id));
    const newCompletedState = targetTask ? !targetTask.completed : true;

    triggerToast(newCompletedState ? '✅ Task completed!' : 'Task marked incomplete');

    const res = await updateTask(id, { completed: newCompletedState });
    if (res.success && res.task) {
      setTasks(prev => prev.map(t => String(t.id) === String(id) ? res.task : t));
    }
  };

  const handleDeleteTask = async (id) => {
    // If it's a calendar event showing in the sidebar, delete the event instead
    if (typeof id === 'string' && id.startsWith('evt-task-')) {
      const realEventId = id.replace('evt-task-', '');
      await handleDeleteEvent(realEventId);
      return;
    }

    setTasks(prev => prev.filter(t => t.id !== id));
    const res = await deleteTask(id);
    if (res.success) {
      triggerToast('Task deleted');
    } else {
      triggerToast('Failed to delete task');
      loadPlannerData();
    }
  };

  // Render Loader/Skeleton view
  if (isLoading) {
    return (
      <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
        {/* Main Grid Skeleton */}
        <div className="flex-1 space-y-6 w-full min-w-0">
          <div className="h-10 bg-[#1D1D22] border border-[#2A2D33] rounded-lg animate-pulse w-full" />
          <div className="h-[500px] bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 flex flex-col space-y-4 animate-pulse">
            <div className="h-8 bg-[#2A2D33]/60 rounded" />
            <div className="flex-1 grid grid-cols-7 gap-1">
              {Array.from({ length: 35 }).map((_, i) => (
                <div key={i} className="bg-[#2A2D33]/30 rounded-lg p-2 flex flex-col justify-between">
                  <div className="w-5 h-5 bg-[#2A2D33]/60 rounded-full" />
                  <div className="h-4 bg-[#2A2D33]/40 rounded w-5/6" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar Skeleton */}
        <div className="w-full lg:w-[340px] bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-5 flex flex-col space-y-6 shrink-0">
          <div className="h-5 bg-[#2A2D33] rounded w-1/3 animate-pulse" />
          <div className="h-1 bg-[#2A2D33] rounded animate-pulse" />
          <div className="h-10 bg-[#2A2D33]/60 rounded animate-pulse" />
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 bg-[#2A2D33]/30 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Render Error view
  if (hasError) {
    return (
      <div className="flex flex-col items-center justify-center text-center p-12 border border-[#C15B4E]/30 bg-[#C15B4E]/5 rounded-xl max-w-lg mx-auto my-12">
        <AlertCircle className="w-10 h-10 text-[#C15B4E] mb-4" />
        <h3 className="text-sm font-bold text-[#FDFDFD] mb-1.5">Couldn't load your planner</h3>
        <p className="text-xs text-[#9E9B9A] mb-5 leading-relaxed">
          An unexpected error occurred while loading your scheduled tasks and planner events.
        </p>
        <Button
          onClick={() => {
            loadPlannerData();
          }}
          className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold text-xs h-9 px-4 rounded-lg flex items-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start w-full relative">
      {/* Left/Main Column: Calendar view */}
      <div className="flex-1 flex flex-col space-y-4 w-full min-w-0">
        <PlannerToolbar
          currentDate={currentDate}
          onNavigate={handleNavigate}
          onToday={handleToday}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onNewEvent={() => {
            setEditingEvent(null);
            setShowEventModal(true);
          }}
        />

        <div className="transition-all duration-200">
          <CalendarView
            viewMode={viewMode}
            currentDate={currentDate}
            selectedDate={selectedDate}
            onSelectDate={(date) => {
              setSelectedDate(date);
              if (date && date.getMonth() !== currentDate.getMonth() && viewMode === 'month') {
                setCurrentDate(date);
              }
            }}
            events={combinedEvents}
            onEditEvent={handleEditEvent}
            onDeleteEvent={handleDeleteEvent}
          />
        </div>
      </div>

      {/* Right Column: Sticky To-Do Checklist Rail */}
      <TaskSidebar
        tasks={sidebarTasks}
        onAddTask={handleAddTask}
        onUpdateTask={handleUpdateTask}
        onToggleTaskComplete={handleToggleTaskComplete}
        onDeleteTask={handleDeleteTask}
      />

      {/* Modals & Dialogs */}
      {showEventModal && (
        <CreateEventModal
          open={showEventModal}
          onOpenChange={(isOpen) => {
            setShowEventModal(isOpen);
            if (!isOpen) setEditingEvent(null);
          }}
          existingEvent={editingEvent}
          onSave={handleSaveEvent}
          defaultDate={selectedDate}
        />
      )}

      <Toast
        message={toastMessage}
        open={toastOpen}
        onClose={() => setToastOpen(false)}
      />
    </div>
  );
}
