'use client';

import React, { useState } from 'react';
import { 
  Users, Sparkles, MessageSquare, Calendar, ChevronRight, 
  Search, SlidersHorizontal, ArrowRight, CheckCircle2, UserPlus, 
  MapPin, Clock, Brain, Languages 
} from 'lucide-react';
import PageHeader from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const initialMatches = [
  {
    id: 'student-1',
    name: 'Priya Sharma',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=128&q=80',
    compatibility: 94,
    online: true,
    timezone: 'GMT+5:30',
    language: 'English, Hindi',
    subjects: ['Physics', 'Mathematics'],
    exam: 'JEE',
    matchReason: 'Both studying Thermodynamics and Rotational Dynamics at advanced levels. Overlapping peak focus window is 9:00 AM - 11:00 AM.',
    strengths: ['Calculus', 'Statics'],
    availability: 'Daily mornings, weekends'
  },
  {
    id: 'student-2',
    name: 'Rohan Desai',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=128&q=80',
    compatibility: 88,
    online: true,
    timezone: 'GMT+5:30',
    language: 'English',
    subjects: ['Chemistry', 'Physics'],
    exam: 'Board',
    matchReason: 'Both working on Organic Chemistry problem set 4. Rohan excels in Reaction Mechanisms where you currently drop points.',
    strengths: ['Mechanisms', 'Thermodynamics'],
    availability: 'Mon/Wed/Fri late nights'
  },
  {
    id: 'student-3',
    name: 'Ananya Iyer',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=128&q=80',
    compatibility: 82,
    online: false,
    timezone: 'GMT+5:30',
    language: 'English, Tamil',
    subjects: ['Mathematics', 'Computer Science'],
    exam: 'SAT',
    matchReason: 'Both preparing for AP Calculus. Ananya scheduled a study room on Integration that has a high focus score.',
    strengths: ['Probability', 'CS Algorithms'],
    availability: 'Weekends only'
  },
  {
    id: 'student-4',
    name: 'Vikram Nair',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=128&q=80',
    compatibility: 76,
    online: false,
    timezone: 'GMT+5:30',
    language: 'English, Malayalam',
    subjects: ['Computer Science'],
    exam: 'Board',
    matchReason: 'Common interest in branching, loops, and Java optimization. Common history in AP CS modules.',
    strengths: ['Java OOP', 'Sorting'],
    availability: 'Tues/Thurs evenings'
  }
];

const previousMatches = [
  { name: 'Rahul V.', date: '3 days ago', duration: '90m', subject: 'Calculus' },
  { name: 'Meera K.', date: 'Last week', duration: '120m', subject: 'Chemistry' }
];

export default function AiMatchingPage() {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All'); // All, Online
  const [selectedStudent, setSelectedStudent] = useState(initialMatches[0]);

  const filteredMatches = initialMatches.filter(student => {
    const matchesSearch = student.name.toLowerCase().includes(search.toLowerCase());
    const matchesSubject = subjectFilter === 'All' || student.subjects.includes(subjectFilter);
    const matchesStatus = statusFilter === 'All' || (statusFilter === 'Online' && student.online);
    return matchesSearch && matchesSubject && matchesStatus;
  });

  return (
    <div className="bg-[#0B0F19] blueprint-grid min-h-full text-[#F8FAFC]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        
        {/* Header */}
        <PageHeader 
          title="AI Study Matching" 
          subtitle="Get matched with students studying the same subjects to schedule sessions or chat."
          breadcrumbs={['Home', 'AI Match']}
        />

        {/* Search and Quick filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="md:col-span-2 flex items-center gap-2.5 px-3 py-2 bg-[#121826] border border-white/[0.06] rounded-xl focus-within:border-white/[0.12] transition-colors w-full">
            <Search className="w-4 h-4 text-[#94A3B8] shrink-0" />
            <input 
              type="text" 
              placeholder="Search recommended students by name..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="bg-transparent border-none text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none w-full"
            />
          </div>

          <div className="flex gap-2 w-full">
            <select
              value={subjectFilter}
              onChange={e => setSubjectFilter(e.target.value)}
              className="flex-1 bg-[#121826] border border-white/[0.06] hover:border-white/[0.12] text-[#F8FAFC] text-xs rounded-xl px-3 py-2 focus:outline-none"
            >
              <option value="All">All Subjects</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Computer Science">Computer Science</option>
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="flex-1 bg-[#121826] border border-white/[0.06] hover:border-white/[0.12] text-[#F8FAFC] text-xs rounded-xl px-3 py-2 focus:outline-none"
            >
              <option value="All">All Status</option>
              <option value="Online">Online Now</option>
            </select>
          </div>
        </div>

        {/* 70/30 Columns split */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* LEFT 70%: Matches list */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
              Recommended Study Partners ({filteredMatches.length})
            </h2>

            <div className="space-y-3">
              {filteredMatches.map(student => (
                <div
                  key={student.id}
                  onClick={() => setSelectedStudent(student)}
                  className={`p-4 bg-[#181F32] border rounded-xl hover:border-white/[0.12] hover:bg-[#1e2640] transition-all duration-150 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4
                    ${selectedStudent?.id === student.id ? 'border-[#D98372]' : 'border-white/[0.06]'}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Avatar with status indicator */}
                    <div className="relative shrink-0">
                      <img src={student.avatar} alt={student.name} className="w-10 h-10 rounded-full object-cover border border-white/[0.08]" />
                      <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#181F32] ${
                        student.online ? 'bg-[#10B981]' : 'bg-[#94A3B8]/40'
                      }`} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#F8FAFC]">{student.name}</span>
                        <Badge variant="accentLight" className="text-[8px] px-1 py-0">{student.compatibility}% Match</Badge>
                      </div>
                      <p className="text-[10px] text-[#94A3B8] mt-0.5">Studies: {student.subjects.join(', ')} · Timezone: {student.timezone}</p>
                      <p className="text-[11px] text-[#94A3B8] line-clamp-1 mt-1 font-light italic">"Matched because {student.matchReason.split('.')[0]}."</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                    <Button variant="outline" size="sm" className="gap-1.5 text-[10px]">
                      <MessageSquare className="w-3 h-3" /> Chat
                    </Button>
                    <Button size="sm" className="gap-1.5 text-[10px]">
                      <UserPlus className="w-3 h-3" /> Invite
                    </Button>
                  </div>
                </div>
              ))}

              {filteredMatches.length === 0 && (
                <div className="p-12 text-center bg-[#121826] border border-white/[0.04] rounded-xl">
                  <Users className="w-8 h-8 text-[#64748B] mx-auto mb-2 opacity-50" />
                  <p className="text-xs text-[#94A3B8]">No matched students found matching your filters.</p>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT 30%: Active match detail & Previous Matches */}
          <div className="space-y-6">
            
            {/* Active match detail */}
            {selectedStudent && (
              <div className="bg-[#181F32] border border-white/[0.06] rounded-xl p-5 space-y-4">
                <div className="flex flex-col items-center text-center">
                  <img src={selectedStudent.avatar} alt={selectedStudent.name} className="w-16 h-16 rounded-full object-cover border border-white/[0.10] mb-3" />
                  <h3 className="text-sm font-bold text-[#F8FAFC]">{selectedStudent.name}</h3>
                  <p className="text-[10px] text-[#94A3B8] mt-0.5">{selectedStudent.timezone} · Exam: {selectedStudent.exam}</p>
                  
                  <div className="flex items-center gap-1.5 mt-2 bg-[#D98372]/10 border border-[#D98372]/20 px-2 py-0.5 rounded-full text-[#D98372]">
                    <Brain className="w-3 h-3" />
                    <span className="text-[9px] font-bold tracking-wide">{selectedStudent.compatibility}% Compatibility Score</span>
                  </div>
                </div>

                <div className="w-full h-px bg-white/[0.05]" />

                {/* Match rationale */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#D98372]" /> Matched Because
                  </span>
                  <p className="text-[11px] text-[#F8FAFC] leading-relaxed font-light">{selectedStudent.matchReason}</p>
                </div>

                {/* Sub details */}
                <div className="space-y-3 pt-1 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[#94A3B8] text-[10px]">Language:</span>
                    <span className="text-[#F8FAFC] text-[10px] flex items-center gap-1 shrink-0"><Languages className="w-3 h-3 text-[#64748B]" /> {selectedStudent.language}</span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[#94A3B8] text-[10px]">Availability:</span>
                    <span className="text-[#F8FAFC] text-[10px] shrink-0 font-medium">{selectedStudent.availability}</span>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-1">
                    <span className="text-[#94A3B8] text-[10px]">Strengths:</span>
                    <div className="flex flex-wrap gap-1">
                      {selectedStudent.strengths.map(s => (
                        <span key={s} className="text-[9px] bg-white/[0.04] border border-white/[0.05] text-[#94A3B8] px-2 py-0.5 rounded">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Schedule study session button */}
                <Button className="w-full gap-2 text-xs">
                  <Calendar className="w-3.5 h-3.5" /> Schedule Study Session
                </Button>
              </div>
            )}

            {/* Previous Matches */}
            <div className="bg-[#181F32] border border-white/[0.06] rounded-xl p-4 space-y-3">
              <h3 className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#94A3B8]" /> Previous Matches
              </h3>

              <div className="space-y-2">
                {previousMatches.map((prev, i) => (
                  <div key={i} className="flex justify-between items-center p-2 rounded-lg bg-white/[0.02] border border-white/[0.04] text-xs">
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">{prev.name}</p>
                      <p className="text-[9px] text-[#94A3B8] mt-0.5">{prev.subject} · {prev.date}</p>
                    </div>
                    <span className="text-[10px] text-[#94A3B8] font-mono shrink-0">{prev.duration}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
