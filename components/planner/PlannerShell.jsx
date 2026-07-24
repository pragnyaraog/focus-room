"use client";

import React, { useState, useEffect } from 'react';
import PlannerToolbar from './PlannerToolbar';
import CalendarView from './CalendarView';
import TaskSidebar from './TaskSidebar';
import CreateEventModal from './CreateEventModal';
import Toast from '@/components/common/Toast';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { recordDailyActivityAction } from '@/app/actions/analytics';

// Helper for generating relative dates
const getRelativeDate = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(0, 0, 0, 0);
  return d;
};

// Seed Calendar Events
const DEFAULT_EVENTS = [
  {
    id: 'evt-1',
    title: 'Study Room: Rotational Mechanics',
    date: getRelativeDate(0), // Today
    startTime: '14:00',
    endTime: '15:30',
    type: 'room',
    description: 'Collaborative study room session solving previous year questions on angular momentum and torque.'
  },
  {
    id: 'evt-2',
    title: '✨ SN1 & SN2 Revision Drill',
    date: getRelativeDate(0), // Today
    startTime: '17:00',
    endTime: '18:15',
    type: 'ai',
    description: 'AI recommended revision block to strengthen nucleophilic substitution reaction kinetics.',
    aiReason: 'Suggested based on your recent note additions to Chemistry mechanisms.'
  },
  {
    id: 'evt-3',
    title: 'Personal: Email Calculus Tutor',
    date: getRelativeDate(1), // Tomorrow
    startTime: '10:00',
    endTime: '10:30',
    type: 'personal',
    description: 'Ask questions regarding vector space base dimensions and coordinates transformation.'
  },
  {
    id: 'evt-4',
    title: 'EXAM: Physics Midterm',
    date: getRelativeDate(3),
    startTime: '09:00',
    endTime: '12:00',
    type: 'exam',
    description: 'Midterm covering Rotational Dynamics, Kinematics, and Thermodynamics.'
  },
  {
    id: 'evt-5',
    title: 'Study Room: Linear Algebra basis',
    date: getRelativeDate(5),
    startTime: '16:00',
    endTime: '17:30',
    type: 'room',
    description: 'Solve problems on span and basis coordinates with Neha and Aditya.'
  },
  {
    id: 'evt-6',
    title: '✨ Graph Traversals Practice',
    date: getRelativeDate(7),
    startTime: '11:00',
    endTime: '12:30',
    type: 'ai',
    description: 'Practice DFS and BFS coding exercises.',
    aiReason: 'Suggested because it is a key topic in upcoming Computer Science exams.'
  },
  {
    id: 'evt-7',
    title: 'Chemistry: Study Reagents List',
    date: getRelativeDate(-1), // Yesterday
    startTime: '15:00',
    endTime: '16:30',
    type: 'personal',
    description: 'Create flashcards for oxidizers and reducers.'
  },
  {
    id: 'evt-8',
    title: 'EXAM: Organic Chemistry Quiz',
    date: getRelativeDate(10),
    startTime: '10:00',
    endTime: '11:30',
    type: 'exam',
    description: 'Quiz on aldehydes, ketones, and carboxylic acids.'
  },
  {
    id: 'evt-9',
    title: 'Study Room: BFS & DFS Coding',
    date: getRelativeDate(12),
    startTime: '14:30',
    endTime: '16:00',
    type: 'room',
    description: 'Write traversal codes in visual debugger sandbox.'
  },
  {
    id: 'evt-10',
    title: 'Personal: Schedule Weekly Review',
    date: getRelativeDate(15),
    startTime: '09:00',
    endTime: '10:00',
    type: 'personal',
    description: 'Plan the syllabus targets for the upcoming fortnight.'
  }
];

// Seed To-Do Tasks
const DEFAULT_TASKS = [
  {
    id: 'tsk-1',
    title: 'Finish Rotational Mechanics problem set',
    priority: 'high',
    dueDate: getRelativeDate(0), // Today
    subject: 'Physics',
    completed: false
  },
  {
    id: 'tsk-2',
    title: 'Review SN1 vs SN2 flashcards',
    priority: 'medium',
    dueDate: getRelativeDate(0), // Today
    subject: 'Chemistry',
    completed: false
  },
  {
    id: 'tsk-3',
    title: 'Email calculus tutor about coordinates homework',
    priority: 'low',
    dueDate: getRelativeDate(1), // Tomorrow
    subject: 'Mathematics',
    completed: false
  },
  {
    id: 'tsk-4',
    title: 'Complete integration techniques worksheet',
    priority: 'high',
    dueDate: getRelativeDate(-1), // Yesterday (Overdue!)
    subject: 'Mathematics',
    completed: false
  },
  {
    id: 'tsk-5',
    title: 'Revise graph DFS and BFS implementations',
    priority: 'medium',
    dueDate: getRelativeDate(2),
    subject: 'Computer Science',
    completed: true
  },
  {
    id: 'tsk-6',
    title: 'Read organic chemistry reducing agents note',
    priority: 'low',
    dueDate: getRelativeDate(4),
    subject: 'Chemistry',
    completed: false
  },
  {
    id: 'tsk-7',
    title: 'Practice vector space dimensions exercises',
    priority: 'high',
    dueDate: getRelativeDate(3),
    subject: 'Mathematics',
    completed: false
  }
];

export default function PlannerShell() {
  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week'
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);

  // States for loaders and errors (simulated for testing)
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  // Load from sessionStorage
  useEffect(() => {
    const timer = setTimeout(() => {
      if (typeof window !== 'undefined') {
        try {
          const cachedEvents = sessionStorage.getItem('studyroom_events');
          const cachedTasks = sessionStorage.getItem('studyroom_tasks');
          if (cachedEvents) {
            setEvents(JSON.parse(cachedEvents));
          } else {
            setEvents(DEFAULT_EVENTS);
            sessionStorage.setItem('studyroom_events', JSON.stringify(DEFAULT_EVENTS));
          }

          if (cachedTasks) {
            setTasks(JSON.parse(cachedTasks));
          } else {
            setTasks(DEFAULT_TASKS);
            sessionStorage.setItem('studyroom_tasks', JSON.stringify(DEFAULT_TASKS));
          }
        } catch (e) {
          console.error("Failed to load planner items from session storage", e);
          setEvents(DEFAULT_EVENTS);
          setTasks(DEFAULT_TASKS);
        }
      }
      setIsLoading(false);
    }, 450);

    return () => clearTimeout(timer);
  }, []);

  const triggerToast = (message) => {
    setToastMessage(message);
    setToastOpen(true);
  };

  const updateEventsState = (newEventsList) => {
    setEvents(newEventsList);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('studyroom_events', JSON.stringify(newEventsList));
      } catch (e) {
        console.error("Failed to cache events", e);
      }
    }
  };

  const updateTasksState = (newTasksList) => {
    setTasks(newTasksList);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('studyroom_tasks', JSON.stringify(newTasksList));
      } catch (e) {
        console.error("Failed to cache tasks", e);
      }
    }
  };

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
  const handleSaveEvent = (eventData) => {
    const exists = events.some(e => e.id === eventData.id);
    let newList;
    if (exists) {
      newList = events.map(e => e.id === eventData.id ? eventData : e);
      triggerToast('Event updated');
    } else {
      newList = [...events, eventData];
      triggerToast('New event created');
    }
    updateEventsState(newList);
    setEditingEvent(null);
  };

  const handleEditEvent = (event) => {
    setEditingEvent(event);
    setShowEventModal(true);
  };

  const handleDeleteEvent = (id) => {
    const newList = events.filter(e => e.id !== id);
    updateEventsState(newList);
    triggerToast('Event deleted');
  };

  // Task Operations
  const handleAddTask = (task) => {
    const newList = [...tasks, task];
    updateTasksState(newList);
    triggerToast('Task added');
  };

  const handleUpdateTask = (taskData) => {
    const newList = tasks.map(t => t.id === taskData.id ? taskData : t);
    updateTasksState(newList);
    triggerToast('Task updated');
  };

  const handleToggleTaskComplete = (id) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    const updated = { ...task, completed: !task.completed };
    const newList = tasks.map(t => t.id === id ? updated : t);
    updateTasksState(newList);
    triggerToast(updated.completed ? 'Task completed!' : 'Task incomplete');
    if (updated.completed) {
      recordDailyActivityAction().catch(err => {
        console.error('Failed to record daily activity for task completion:', err);
      });
    }
  };

  const handleDeleteTask = (id) => {
    const newList = tasks.filter(t => t.id !== id);
    updateTasksState(newList);
    triggerToast('Task deleted');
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
            setHasError(false);
            setIsLoading(true);
            setTimeout(() => setIsLoading(false), 500);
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
              // Shift current active month relative if clicking leading/trailing days
              if (date.getMonth() !== currentDate.getMonth() && viewMode === 'month') {
                setCurrentDate(date);
              }
            }}
            events={events}
            onEditEvent={handleEditEvent}
            onDeleteEvent={handleDeleteEvent}
          />
        </div>
      </div>

      {/* Right Column: Sticky To-Do Checklist Rail */}
      <TaskSidebar
        tasks={tasks}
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
