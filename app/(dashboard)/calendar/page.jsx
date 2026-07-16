'use client';

import React, { useState } from 'react';
import { 
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, 
  Plus, Sparkles, Clock, BookOpen, AlertCircle, Video,
  CheckCircle2, X
} from 'lucide-react';
import PageHeader from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

// Mock current month (simplified for demo)
const daysInMonth = Array.from({ length: 31 }, (_, i) => i + 1);
const startDayOfWeek = 3; // e.g., starts on Wednesday

// Mock Events
const events = {
  4: [{ type: 'room', title: 'Advanced Mechanics', time: '14:30', color: 'bg-[#D98372]/20 text-[#D98372] border-[#D98372]/30' }],
  12: [{ type: 'exam', title: 'Calculus Midterm', time: '09:00', color: 'bg-[#EF4444]/20 text-[#EF4444] border-[#EF4444]/30' }],
  15: [{ type: 'assignment', title: 'CS Project Due', time: '23:59', color: 'bg-[#FBBF24]/20 text-[#FBBF24] border-[#FBBF24]/30' }],
  18: [
    { type: 'room', title: 'Organic Chem', time: '18:00', color: 'bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30' },
    { type: 'suggestion', title: 'AI Suggested Focus', time: '20:00', color: 'bg-white/[0.05] text-[#F8FAFC] border-dashed border-white/[0.2]' }
  ],
  22: [{ type: 'suggestion', title: 'AI Suggested Focus', time: '10:00', color: 'bg-white/[0.05] text-[#F8FAFC] border-dashed border-white/[0.2]' }],
};

const aiSuggestions = [
  { id: 1, topic: 'Review Rotational Dynamics', reason: 'You struggled with this topic in recent quizzes.', time: 'Tomorrow, 14:00 (2h)' },
  { id: 2, topic: 'Calculus Practice', reason: 'Upcoming midterm on the 12th.', time: 'Thursday, 09:00 (1.5h)' },
];

export default function CalendarPage() {
  const [selectedDate, setSelectedDate] = useState(18);
  const [showModal, setShowModal] = useState(false);

  return (
    <div className="bg-[#0B0F19] blueprint-grid min-h-full text-[#F8FAFC]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        
        <PageHeader 
          title="Study Scheduler" 
          subtitle="Plan your sessions, track deadlines, and schedule AI-recommended revision blocks."
          breadcrumbs={['Home', 'Calendar']}
          action={
            <Button onClick={() => setShowModal(true)} className="gap-2">
              <Plus className="w-4 h-4" /> New Event
            </Button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start h-[calc(100vh-140px)] min-h-[600px]">
          
          {/* Main Calendar Area (75%) */}
          <div className="lg:col-span-3 bg-[#121826] border border-white/[0.06] rounded-xl h-full flex flex-col">
            
            {/* Calendar Header */}
            <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-4">
                <h2 className="text-sm font-bold text-[#F8FAFC]">November 2026</h2>
                <div className="flex items-center gap-1">
                  <button className="p-1 rounded hover:bg-white/[0.06] text-[#94A3B8] transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                  <button className="text-[10px] font-semibold text-[#F8FAFC] px-2 py-1 bg-white/[0.04] rounded hover:bg-white/[0.08]">Today</button>
                  <button className="p-1 rounded hover:bg-white/[0.06] text-[#94A3B8] transition-colors"><ChevronRight className="w-4 h-4" /></button>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-medium text-[#94A3B8]">
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-[#D98372]" /> Study Room</div>
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-[#EF4444]" /> Exam</div>
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-[#FBBF24]" /> Deadline</div>
              </div>
            </div>

            {/* Days of week */}
            <div className="grid grid-cols-7 border-b border-white/[0.06] bg-[#181F32]/50">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="py-2 text-center text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider">
                  {day}
                </div>
              ))}
            </div>

            {/* Grid */}
            <div className="flex-1 grid grid-cols-7 auto-rows-fr bg-white/[0.02] gap-[1px]">
              {/* Empty padding days */}
              {Array.from({ length: startDayOfWeek }).map((_, i) => (
                <div key={`empty-${i}`} className="bg-[#121826] p-2" />
              ))}
              
              {/* Actual days */}
              {daysInMonth.map(day => {
                const isSelected = selectedDate === day;
                const isToday = day === 18; // mock today
                const dayEvents = events[day] || [];

                return (
                  <div 
                    key={day}
                    onClick={() => setSelectedDate(day)}
                    className={`bg-[#121826] p-2 hover:bg-[#181F32] transition-colors cursor-pointer flex flex-col group ${isSelected ? 'ring-1 ring-inset ring-[#D98372]/50' : ''}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full ${isToday ? 'bg-[#D98372] text-white' : 'text-[#F8FAFC]'}`}>
                        {day}
                      </span>
                      {dayEvents.length > 0 && <span className="text-[9px] text-[#94A3B8] group-hover:opacity-100 opacity-0 transition-opacity">+</span>}
                    </div>

                    <div className="space-y-1 flex-1 overflow-y-auto custom-scrollbar pr-1">
                      {dayEvents.map((ev, i) => (
                        <div 
                          key={i} 
                          className={`text-[9px] font-medium px-1.5 py-1 rounded border truncate ${ev.color}`}
                          title={`${ev.time} - ${ev.title}`}
                        >
                          <span className="opacity-75 mr-1 font-mono">{ev.time}</span>
                          {ev.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              
              {/* Fill remaining cells to complete grid (42 total cells usually for 6 weeks) */}
              {Array.from({ length: 42 - (daysInMonth.length + startDayOfWeek) }).map((_, i) => (
                <div key={`end-empty-${i}`} className="bg-[#121826] p-2" />
              ))}
            </div>
          </div>

          {/* Right Sidebar (25%): AI Revision Planner */}
          <div className="lg:col-span-1 bg-[#181F32] border border-white/[0.06] rounded-xl h-full flex flex-col hidden lg:flex">
            <div className="p-4 border-b border-white/[0.06] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D98372]" />
              <h3 className="text-xs font-semibold text-[#F8FAFC]">AI Revision Planner</h3>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
              
              {/* Daily Agenda Focus */}
              <div>
                <h4 className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-3">
                  Agenda for Nov {selectedDate}
                </h4>
                
                {events[selectedDate]?.length > 0 ? (
                  <div className="space-y-2">
                    {events[selectedDate].map((ev, i) => (
                      <div key={i} className="p-3 bg-[#0B0F19] border border-white/[0.04] rounded-lg">
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-[10px] font-bold text-[#F8FAFC]">{ev.title}</span>
                          <span className="text-[9px] font-mono text-[#94A3B8]">{ev.time}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="accentLight" className="text-[8px] px-1 py-0">{ev.type}</Badge>
                          {ev.type === 'room' && (
                            <button className="text-[9px] font-semibold text-[#10B981] hover:underline ml-auto flex items-center gap-1">
                              <Video className="w-3 h-3" /> Join Room
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-[#0B0F19] border border-white/[0.04] rounded-lg text-center">
                    <p className="text-[10px] text-[#94A3B8]">No events scheduled for this day.</p>
                  </div>
                )}
              </div>

              {/* AI Recommendations */}
              <div>
                <h4 className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-3 flex items-center justify-between">
                  Suggested Blocks
                  <Badge variant="outline" className="text-[8px] border-[#D98372]/30 text-[#D98372]">High Priority</Badge>
                </h4>
                <div className="space-y-3">
                  {aiSuggestions.map(sugg => (
                    <div key={sugg.id} className="p-3 border border-dashed border-white/[0.12] rounded-lg bg-white/[0.01] hover:bg-white/[0.03] transition-colors group">
                      <div className="flex items-start gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-[#D98372] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-[11px] font-semibold text-[#F8FAFC] group-hover:text-[#D98372] transition-colors">{sugg.topic}</p>
                          <p className="text-[9px] text-[#94A3B8] mt-1 leading-relaxed">{sugg.reason}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <Clock className="w-3 h-3 text-[#94A3B8]" />
                            <span className="text-[9px] font-mono text-[#94A3B8]">{sugg.time}</span>
                          </div>
                          <Button size="sm" className="w-full mt-3 text-[10px] h-7">
                            Schedule to Calendar
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Simple Add Event Modal (Hidden by default) */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-[#181F32] border border-white/[0.1] rounded-xl w-full max-w-sm p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-[#F8FAFC]">New Event</h3>
                <button onClick={() => setShowModal(false)} className="text-[#94A3B8] hover:text-[#F8FAFC]">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-semibold text-[#94A3B8] uppercase">Title</label>
                  <input type="text" className="w-full mt-1 bg-[#121826] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#D98372]/50" placeholder="e.g. Study Group" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-semibold text-[#94A3B8] uppercase">Date</label>
                    <input type="date" className="w-full mt-1 bg-[#121826] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#D98372]/50" />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-[#94A3B8] uppercase">Time</label>
                    <input type="time" className="w-full mt-1 bg-[#121826] border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#D98372]/50" />
                  </div>
                </div>
                <Button className="w-full" onClick={() => setShowModal(false)}>
                  Save Event
                </Button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
