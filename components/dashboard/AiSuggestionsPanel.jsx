import React from 'react';
import { Sparkles, ArrowRight, AlertCircle, BookOpen, Clock, Zap, TrendingDown, Star, Calendar } from 'lucide-react';

const todayGoal = {
  label: "Today's Goal",
  detail: "Complete Thermodynamics Ch.4 revision + 1 group session",
  progress: 60,
};

const coachSections = [
  {
    id: "recommendation",
    icon: Sparkles,
    iconColor: "#D98372",
    category: "Today's Recommendation",
    title: "Start with Thermodynamics",
    body: "You scored 58% on last week's quiz. A focused 45-min session before Friday's group review will raise retention significantly.",
    action: "Start session",
  },
  {
    id: "weak",
    icon: TrendingDown,
    iconColor: "#FBBF24",
    category: "Weak Topic",
    title: "SN1 vs SN2 Mechanisms",
    body: "3 unanswered doubts and a quiz score of 51%. Review the backside attack mechanism before your Organic Chemistry session.",
    action: "Open notes",
  },
  {
    id: "revision",
    icon: Clock,
    iconColor: "#10B981",
    category: "Revision Reminder",
    title: "Newton's Laws due for review",
    body: "Last reviewed 14 days ago. Spaced repetition suggests today is the optimal time to reinforce this topic.",
    action: "Revise now",
  },
  {
    id: "tip",
    icon: Zap,
    iconColor: "#94A3B8",
    category: "Focus Tip",
    title: "Your peak focus window is 9–11 AM",
    body: "Study data shows your session quality drops 22% after 8 PM. Schedule complex topics in the morning.",
    action: null,
  },
  {
    id: "room",
    icon: Star,
    iconColor: "#D98372",
    category: "Recommended Room",
    title: "Late Night Calculus — 3 peers",
    body: "80% subject overlap with Priya, Rohan, and Ananya. Session starts in 18 minutes.",
    action: "Join room",
  },
  {
    id: "deadline",
    icon: Calendar,
    iconColor: "#EF4444",
    category: "Upcoming Deadline",
    title: "Maths assignment — 2 days left",
    body: "Integration by parts worksheet. You've completed 40% of the expected material. Accelerate tomorrow.",
    action: "Open planner",
  },
];

export default function AiSuggestionsPanel() {
  return (
    <aside className="space-y-4">
      {/* Panel header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[#D98372]/10 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-[#D98372]" />
          </div>
          <h2 className="text-sm font-semibold text-[#F8FAFC]">AI Coach</h2>
        </div>
        <span className="text-[9px] font-semibold bg-[#D98372]/10 text-[#D98372] border border-[#D98372]/20 px-2 py-0.5 rounded-full tracking-wider uppercase">
          Personalized
        </span>
      </div>

      {/* Today's Goal card */}
      <div className="bg-[#181F32] border border-white/[0.06] rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-[#94A3B8]" />
          <span className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider">
            {todayGoal.label}
          </span>
        </div>
        <p className="text-xs text-[#F8FAFC] leading-relaxed">{todayGoal.detail}</p>
        <div className="space-y-1.5">
          <div className="flex justify-between text-[10px]">
            <span className="text-[#94A3B8]">Daily progress</span>
            <span className="text-[#D98372] font-semibold">{todayGoal.progress}%</span>
          </div>
          <div className="h-1 bg-[#1E2640] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#D98372] rounded-full transition-all duration-700"
              style={{ width: `${todayGoal.progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Coach cards */}
      <div className="space-y-2.5">
        {coachSections.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="bg-[#181F32] border border-white/[0.06] rounded-xl p-4 hover:border-white/[0.10] transition-colors duration-150 group"
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: item.iconColor }} />
                <span className="text-[9px] font-semibold text-[#94A3B8] uppercase tracking-wider">
                  {item.category}
                </span>
              </div>
              <p className="text-xs font-semibold text-[#F8FAFC] mb-1.5 leading-snug">{item.title}</p>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">{item.body}</p>
              {item.action && (
                <button className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-[#D98372] hover:text-[#F8FAFC] transition-colors duration-150 group/btn">
                  {item.action}
                  <ArrowRight className="w-3 h-3 transition-transform duration-150 group-hover/btn:translate-x-0.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
