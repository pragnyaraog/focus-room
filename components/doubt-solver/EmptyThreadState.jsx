import React from 'react';
import PromptChips from './PromptChips';
import { HelpCircle } from 'lucide-react';

export default function EmptyThreadState({ onSelectChip }) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 min-h-[400px] max-w-lg mx-auto space-y-6">
      {/* Decorative Icon */}
      <div className="w-12 h-12 rounded-2xl bg-[#B36357]/10 flex items-center justify-center select-none">
        <HelpCircle className="h-6 w-6 text-[#B36357]" />
      </div>

      {/* Headline & Subhead */}
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-[#FDFDFD]">What are you stuck on?</h2>
        <p className="text-xs text-[#9E9B9A] max-w-sm mx-auto leading-relaxed">
          Ask any academic doubt or upload your course syllabus to get guided derivations, concept clarifications, and cited solutions.
        </p>
      </div>

      {/* Suggested prompts chips */}
      <PromptChips onSelectChip={onSelectChip} />
    </div>
  );
}
