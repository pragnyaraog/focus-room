"use client";

import React from 'react';

// Reusing some visual subject color mapping (approximate if not imported)
const SUBJECT_COLORS = {
  Physics: 'bg-[#6366F1]',
  Chemistry: 'bg-[#22C55E]',
  Mathematics: 'bg-[#D9A441]',
  'Computer Science': 'bg-[#B36357]'
};

export default function OverviewTab() {
  const subjects = ['Physics', 'Chemistry', 'Mathematics', 'Computer Science'];
  const styles = ['Quiet focus', 'Discussion-heavy', 'Morning studier', 'Pomodoro 50/10'];

  return (
    <div className="space-y-10">
      {/* Subjects Section */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Subjects</h3>
        <div className="flex flex-wrap gap-2">
          {subjects.map(subject => (
            <div key={subject} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1D1D22] border border-[#2A2D33]">
              <div className={`w-2 h-2 rounded-full ${SUBJECT_COLORS[subject] || 'bg-[#737171]'}`} />
              <span className="text-xs font-semibold text-[#FDFDFD]">{subject}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Study Style Section */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Study Style</h3>
        <div className="flex flex-wrap gap-2">
          {styles.map(style => (
            <div key={style} className="px-3 py-1.5 rounded-full border border-[#2A2D33] text-xs font-semibold text-[#9E9B9A]">
              {style}
            </div>
          ))}
        </div>
      </section>

      {/* About Section */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">About</h3>
        <div className="p-5 rounded-xl bg-[#1D1D22] border border-[#2A2D33]">
          <p className="text-sm text-[#9E9B9A] leading-relaxed">
            I'm currently preparing for the JEE Advanced and love diving deep into physics and advanced mathematics. 
            I find that explaining concepts to others helps solidify my own understanding, which is why I'm always looking 
            for collaborative study sessions. On weekends, I usually do long 3-hour mock tests, but during the week I stick 
            to strict 50-minute pomodoro blocks. Reach out if you want to tackle some difficult mechanics problems together!
          </p>
        </div>
      </section>
    </div>
  );
}
