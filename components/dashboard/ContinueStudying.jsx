import React from 'react';
import { BookOpen, Clock, ArrowRight, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { studySubjects } from './data/dashboard-data';

const difficultyConfig = {
  Hard: { label: 'Hard', cls: 'bg-[#EF4444]/10 text-[#EF4444]' },
  Medium: { cls: 'bg-[#FBBF24]/10 text-[#FBBF24]', label: 'Medium' },
  Easy: { cls: 'bg-[#10B981]/10 text-[#10B981]', label: 'Easy' },
};

export default function ContinueStudying() {
  if (studySubjects.length === 0) return null;
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Continue Studying</h2>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">Pick up where you left off</p>
        </div>
        <a href="/notes" onClick={e => e.preventDefault()}
          className="text-[11px] text-[#94A3B8] hover:text-[#D98372] flex items-center gap-1 transition-colors">
          View all <ArrowRight className="w-3 h-3" />
        </a>
      </div>

      <div className="relative">
        <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory scrollbar-none">
          {studySubjects.map((subject) => {
            const diff = difficultyConfig[subject.difficulty] || difficultyConfig.Medium;
            return (
              <div
                key={subject.id}
                className="w-[230px] shrink-0 snap-start flex flex-col justify-between p-4 bg-[#181F32] border border-white/[0.06] rounded-xl hover:border-white/[0.12] hover:bg-[#1e2640] transition-all duration-150 group cursor-pointer"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#F8FAFC] leading-snug line-clamp-2 flex-1">
                      {subject.name}
                    </h3>
                    <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${diff.cls}`}>
                      {diff.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-[#94A3B8]">
                    <Clock className="w-3 h-3" />
                    <span>Last studied {subject.lastStudied}</span>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[#94A3B8]">Progress</span>
                    <span className="text-[#D98372] font-semibold">{subject.progress}%</span>
                  </div>
                  <div className="h-1 bg-[#1E2640] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#D98372] rounded-full transition-all duration-700"
                      style={{ width: `${subject.progress}%` }}
                    />
                  </div>
                  <div className="pt-2">
                    <button className="w-full text-[10px] font-semibold text-[#D98372] hover:text-[#F8FAFC] border border-[#D98372]/20 hover:border-[#D98372]/50 hover:bg-[#D98372]/5 px-3 py-1.5 rounded-lg transition-all duration-150 flex items-center justify-center gap-1.5">
                      Continue <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {/* Right fade mask */}
        <div className="absolute right-0 top-0 bottom-1 w-10 bg-gradient-to-l from-[#0B0F19] to-transparent pointer-events-none rounded-r-xl" />
      </div>
    </section>
  );
}
