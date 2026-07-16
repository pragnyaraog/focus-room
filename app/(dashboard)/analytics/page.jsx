'use client';

import React from 'react';
import { 
  BarChart2, TrendingUp, Clock, Flame, Calendar, 
  Target, Zap, ChevronRight, Activity
} from 'lucide-react';
import PageHeader from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

// Mock Data for charts
const weeklyData = [
  { day: 'Mon', hours: 2.5 },
  { day: 'Tue', hours: 3.8 },
  { day: 'Wed', hours: 1.5 },
  { day: 'Thu', hours: 4.2 },
  { day: 'Fri', hours: 5.0 },
  { day: 'Sat', hours: 6.5 },
  { day: 'Sun', hours: 3.0 },
];

const subjectDistribution = [
  { name: 'Physics', percentage: 45, color: '#D98372', radius: 40 },
  { name: 'Chemistry', percentage: 30, color: '#10B981', radius: 32 },
  { name: 'Mathematics', percentage: 25, color: '#FBBF24', radius: 24 },
];

const timelineEvents = [
  { time: '14:30', title: 'Peak Focus Achieved', description: 'During "Advanced Mechanics Grind"', icon: Flame, color: 'text-[#D98372]' },
  { time: '11:00', title: 'Session Completed', description: 'Organic Chemistry Problem Set (2h)', icon: Target, color: 'text-[#10B981]' },
  { time: '09:15', title: 'Joined Study Room', description: 'With 3 peers in Biology', icon: Activity, color: 'text-[#94A3B8]' },
];

export default function AnalyticsPage() {
  
  // Create a 52x7 grid for heatmap
  const renderHeatmap = () => {
    const weeks = [];
    for (let i = 0; i < 52; i++) {
      const days = [];
      for (let j = 0; j < 7; j++) {
        // Randomize intensity 0-4
        const intensity = Math.random() > 0.3 ? Math.floor(Math.random() * 4) + 1 : 0;
        let colorClass = 'bg-white/[0.03]'; // 0
        if (intensity === 1) colorClass = 'bg-[#10B981]/20';
        if (intensity === 2) colorClass = 'bg-[#10B981]/50';
        if (intensity === 3) colorClass = 'bg-[#10B981]/80';
        if (intensity === 4) colorClass = 'bg-[#10B981]';

        days.push(
          <div 
            key={`${i}-${j}`} 
            className={`w-2.5 h-2.5 rounded-sm ${colorClass} hover:ring-1 ring-white/50 cursor-pointer transition-all duration-150`}
            title={`Intensity: ${intensity}`}
          />
        );
      }
      weeks.push(<div key={`week-${i}`} className="flex flex-col gap-1">{days}</div>);
    }
    return weeks;
  };

  // SVG Line chart generator
  const maxHours = Math.max(...weeklyData.map(d => d.hours));
  const renderLineChart = () => {
    const points = weeklyData.map((d, index) => {
      const x = (index / (weeklyData.length - 1)) * 100;
      const y = 100 - (d.hours / maxHours) * 100;
      return `${x},${y}`;
    }).join(' L ');
    
    // Create a bezier curve string
    const curvePoints = weeklyData.map((d, index) => {
      const x = (index / (weeklyData.length - 1)) * 100;
      const y = 100 - (d.hours / maxHours) * 100;
      return {x, y};
    });

    let d = `M ${curvePoints[0].x},${curvePoints[0].y}`;
    for (let i = 0; i < curvePoints.length - 1; i++) {
      const p1 = curvePoints[i];
      const p2 = curvePoints[i + 1];
      const midX = (p1.x + p2.x) / 2;
      d += ` C ${midX},${p1.y} ${midX},${p2.y} ${p2.x},${p2.y}`;
    }

    return (
      <svg className="w-full h-32 overflow-visible" viewBox="0 -10 100 120" preserveAspectRatio="none">
        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map(val => (
          <line key={val} x1="0" y1={val} x2="100" y2={val} stroke="white" strokeOpacity="0.04" strokeWidth="1" />
        ))}
        {/* Gradient fill */}
        <defs>
          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D98372" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#D98372" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${d} L 100,100 L 0,100 Z`} fill="url(#chartGradient)" />
        {/* Line */}
        <path d={d} fill="none" stroke="#D98372" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {/* Data points */}
        {curvePoints.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="2.5" fill="#181F32" stroke="#D98372" strokeWidth="1.5" className="hover:r-3 cursor-pointer transition-all" />
        ))}
      </svg>
    );
  };

  return (
    <div className="bg-[#0B0F19] blueprint-grid min-h-full text-[#F8FAFC]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <PageHeader 
          title="Performance Analytics" 
          subtitle="Track your study hours, focus metrics, and historical consistency."
          breadcrumbs={['Home', 'Analytics']}
          action={
            <Button variant="outline" className="gap-2 text-[#94A3B8]">
              <Calendar className="w-4 h-4" /> This Month
            </Button>
          }
        />

        {/* Top 4 Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-[#181F32] border border-white/[0.06] rounded-xl flex items-center justify-between group hover:border-white/[0.12] transition-colors">
            <div>
              <p className="text-[10px] font-medium text-[#94A3B8] uppercase tracking-wider mb-1">Total Hours</p>
              <h3 className="text-2xl font-bold text-[#F8FAFC]">124.5</h3>
              <p className="text-[10px] text-[#10B981] mt-1 flex items-center gap-0.5">
                <TrendingUp className="w-3 h-3" /> +12% from last month
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#10B981]/10 flex items-center justify-center text-[#10B981]">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="p-4 bg-[#181F32] border border-white/[0.06] rounded-xl flex items-center justify-between group hover:border-white/[0.12] transition-colors">
            <div>
              <p className="text-[10px] font-medium text-[#94A3B8] uppercase tracking-wider mb-1">Focus Score</p>
              <h3 className="text-2xl font-bold text-[#F8FAFC]">88<span className="text-sm text-[#94A3B8] font-medium">/100</span></h3>
              <p className="text-[10px] text-[#10B981] mt-1 flex items-center gap-0.5">
                <TrendingUp className="w-3 h-3" /> Top 5% of users
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#D98372]/10 flex items-center justify-center text-[#D98372]">
              <Target className="w-5 h-5" />
            </div>
          </div>

          <div className="p-4 bg-[#181F32] border border-white/[0.06] rounded-xl flex items-center justify-between group hover:border-white/[0.12] transition-colors">
            <div>
              <p className="text-[10px] font-medium text-[#94A3B8] uppercase tracking-wider mb-1">Current Streak</p>
              <h3 className="text-2xl font-bold text-[#F8FAFC]">14<span className="text-sm text-[#94A3B8] font-medium"> days</span></h3>
              <p className="text-[10px] text-[#FBBF24] mt-1 flex items-center gap-0.5">
                <Flame className="w-3 h-3" /> Best: 21 days
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#FBBF24]/10 flex items-center justify-center text-[#FBBF24]">
              <Flame className="w-5 h-5" />
            </div>
          </div>

          <div className="p-4 bg-[#181F32] border border-white/[0.06] rounded-xl flex items-center justify-between group hover:border-white/[0.12] transition-colors">
            <div>
              <p className="text-[10px] font-medium text-[#94A3B8] uppercase tracking-wider mb-1">Rooms Joined</p>
              <h3 className="text-2xl font-bold text-[#F8FAFC]">42</h3>
              <p className="text-[10px] text-[#94A3B8] mt-1 flex items-center gap-0.5">
                Avg. 1.2 per day
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-white/[0.05] flex items-center justify-center text-[#F8FAFC]">
              <Activity className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Main Charts Area */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Weekly Trend (Left 2/3) */}
          <div className="lg:col-span-2 bg-[#121826] border border-white/[0.06] rounded-xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-[#D98372]" /> Study Hours Trend
                </h3>
                <p className="text-[10px] text-[#94A3B8] mt-1">Daily distribution over the last 7 days</p>
              </div>
              <Badge variant="accentLight" className="text-[10px]">Peak: Saturday (6.5h)</Badge>
            </div>

            <div className="w-full flex-1">
              {renderLineChart()}
              
              {/* X Axis labels */}
              <div className="flex justify-between mt-3 px-1 text-[10px] text-[#94A3B8]">
                {weeklyData.map(d => (
                  <span key={d.day}>{d.day}</span>
                ))}
              </div>
            </div>
          </div>

          {/* Subject Distribution (Right 1/3) */}
          <div className="bg-[#121826] border border-white/[0.06] rounded-xl p-5">
            <h3 className="text-xs font-semibold text-[#F8FAFC] mb-1">Subject Focus</h3>
            <p className="text-[10px] text-[#94A3B8] mb-6">Distribution by time spent</p>

            <div className="flex items-center justify-center py-4">
              <svg className="w-32 h-32" viewBox="0 0 100 100">
                {/* Concentric Circles */}
                {subjectDistribution.map((sub, i) => (
                  <circle 
                    key={`bg-${i}`}
                    cx="50" cy="50" r={sub.radius}
                    fill="none" stroke="white" strokeOpacity="0.04" strokeWidth="4"
                  />
                ))}
                {subjectDistribution.map((sub, i) => {
                  const circumference = 2 * Math.PI * sub.radius;
                  const strokeDasharray = `${(sub.percentage / 100) * circumference} ${circumference}`;
                  return (
                    <circle 
                      key={`fg-${i}`}
                      cx="50" cy="50" r={sub.radius}
                      fill="none" stroke={sub.color} strokeWidth="4" strokeLinecap="round"
                      strokeDasharray={strokeDasharray}
                      strokeDashoffset={circumference / 4} // Start at top
                      className="origin-center -rotate-90 transition-all duration-1000 ease-out"
                    />
                  );
                })}
              </svg>
            </div>

            <div className="space-y-3 mt-4">
              {subjectDistribution.map(sub => (
                <div key={sub.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: sub.color }} />
                    <span className="text-[11px] text-[#F8FAFC]">{sub.name}</span>
                  </div>
                  <span className="text-[11px] text-[#94A3B8] font-medium">{sub.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Heatmap & Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Activity Heatmap */}
          <div className="lg:col-span-2 bg-[#121826] border border-white/[0.06] rounded-xl p-5 overflow-hidden">
            <div className="flex justify-between items-end mb-6">
              <div>
                <h3 className="text-xs font-semibold text-[#F8FAFC] mb-1">Consistency Heatmap</h3>
                <p className="text-[10px] text-[#94A3B8]">248 contributions in the last year</p>
              </div>
              <div className="flex items-center gap-2 text-[9px] text-[#94A3B8]">
                <span>Less</span>
                <div className="flex gap-1">
                  <div className="w-2.5 h-2.5 rounded-sm bg-white/[0.03]" />
                  <div className="w-2.5 h-2.5 rounded-sm bg-[#10B981]/20" />
                  <div className="w-2.5 h-2.5 rounded-sm bg-[#10B981]/50" />
                  <div className="w-2.5 h-2.5 rounded-sm bg-[#10B981]/80" />
                  <div className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" />
                </div>
                <span>More</span>
              </div>
            </div>

            <div className="overflow-x-auto custom-scrollbar pb-2">
              <div className="flex gap-1 min-w-max">
                {renderHeatmap()}
              </div>
            </div>
          </div>

          {/* Productivity Timeline */}
          <div className="bg-[#121826] border border-white/[0.06] rounded-xl p-5">
            <h3 className="text-xs font-semibold text-[#F8FAFC] mb-6 flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#FBBF24]" /> Today's Timeline
            </h3>

            <div className="relative border-l border-white/[0.06] ml-2.5 space-y-6">
              {timelineEvents.map((event, i) => (
                <div key={i} className="relative pl-5">
                  {/* Timeline dot */}
                  <div className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-[#181F32] border-2 border-[#121826] ring-1 ring-white/[0.12]" />
                  
                  <p className="text-[9px] font-bold text-[#94A3B8] font-mono mb-1">{event.time}</p>
                  <div className="flex items-start gap-2">
                    <event.icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${event.color}`} />
                    <div>
                      <p className="text-[11px] font-semibold text-[#F8FAFC]">{event.title}</p>
                      <p className="text-[10px] text-[#94A3B8]">{event.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            <button className="w-full mt-6 py-2 border border-white/[0.06] hover:bg-white/[0.02] rounded-lg text-[10px] font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition-colors">
              View Full History
            </button>
          </div>
          
        </div>
      </div>
    </div>
  );
}
