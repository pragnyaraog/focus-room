import React, { useState } from 'react';
import { BookOpen, Check, X, ArrowRight, Play } from 'lucide-react';
import { Button } from '../ui/button';

export default function DashboardEmptyState({ onStartSession }) {
  const [checklistVisible, setChecklistVisible] = useState(true);
  const [checklist, setChecklist] = useState([
    { id: 1, text: "Set your academic subjects & target goals", completed: true },
    { id: 2, text: "Join an active virtual peer study room", completed: false },
    { id: 3, text: "Submit a question to the AI Doubt Solver", completed: false }
  ]);

  const toggleCheck = (id) => {
    setChecklist(prev => prev.map(item => 
      item.id === id ? { ...item, completed: !item.completed } : item
    ));
  };

  return (
    <div className="space-y-6 w-full">
      {/* Onboarding Checklist Card */}
      {checklistVisible && (
        <div className="relative p-6 bg-[#1D1D22] border border-[#2A2D33] rounded-[13px] shadow-md transition-all duration-150">
          <button 
            onClick={() => setChecklistVisible(false)}
            className="absolute top-4 right-4 p-1.5 rounded-full text-[#737171] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/40 transition-all duration-150"
            aria-label="Dismiss checklist"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <span className="text-[9px] font-bold text-[#D98B7D] bg-[#D98B7D]/10 border border-[#D98B7D]/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            Getting Started
          </span>
          
          <h4 className="text-sm font-semibold text-[#FDFDFD] mt-3 mb-4">
            Complete your onboarding checklist
          </h4>

          <div className="space-y-3">
            {checklist.map((step) => (
              <div 
                key={step.id} 
                onClick={() => toggleCheck(step.id)}
                className="flex items-center gap-3 cursor-pointer group select-none"
              >
                <div className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all duration-150 ${
                  step.completed 
                    ? 'bg-[#B36357] border-[#B36357] text-[#FDFDFD]' 
                    : 'border-[#2A2D33] group-hover:border-[#B36357]/60'
                }`}>
                  {step.completed && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
                <span className={`text-xs transition-colors ${
                  step.completed 
                    ? 'text-[#737171] line-through font-normal' 
                    : 'text-[#9E9B9A] group-hover:text-[#FDFDFD] font-medium'
                }`}>
                  {step.text}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Empty State Panel */}
      <div className="flex flex-col items-center justify-center p-12 bg-[#1D1D22] border border-[#2A2D33] rounded-[13px] text-center shadow-md">
        <div className="w-12 h-12 rounded-full bg-[#1D1D22] border border-[#2A2D33] flex items-center justify-center mb-6">
          <BookOpen className="w-5 h-5 text-[#737171]" />
        </div>

        <h3 className="text-base font-semibold text-[#FDFDFD] tracking-tight">
          You haven't started a study session yet
        </h3>
        
        <p className="text-xs text-[#9E9B9A] mt-2 max-w-sm leading-relaxed">
          Create a private study room, join an ongoing peer group session, or consult our AI matchmaker to find your ideal study partner.
        </p>

        <Button
          onClick={onStartSession}
          className="mt-6 flex items-center gap-1.5 active:scale-[0.98]"
        >
          Start your first session
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
