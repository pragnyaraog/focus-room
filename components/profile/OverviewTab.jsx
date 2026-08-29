"use client";

import React from 'react';

const SUBJECT_COLORS = {
  Physics: 'bg-[#6366F1]',
  Chemistry: 'bg-[#22C55E]',
  Mathematics: 'bg-[#D9A441]',
  'Computer Science': 'bg-[#B36357]',
  Biology: 'bg-[#60A5FA]',
  English: 'bg-[#F472B6]',
};

export default function OverviewTab({ profile = null }) {
  const subjects = Array.isArray(profile?.study_interests) ? profile.study_interests : [];
  const styles = Array.isArray(profile?.study_style) ? profile.study_style : [];
  const bio = profile?.bio || '';

  return (
    <div className="space-y-10">
      {/* Subjects Section */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Subjects</h3>
        {subjects.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {subjects.map(subject => (
              <div key={subject} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1D1D22] border border-[#2A2D33]">
                <div className={`w-2 h-2 rounded-full ${SUBJECT_COLORS[subject] || 'bg-[#737171]'}`} />
                <span className="text-xs font-semibold text-[#FDFDFD]">{subject}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#737171]">No subjects added yet.</p>
        )}
      </section>

      {/* Study Style Section */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Study Style</h3>
        {styles.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {styles.map(style => (
              <div key={style} className="px-3 py-1.5 rounded-full border border-[#2A2D33] text-xs font-semibold text-[#9E9B9A]">
                {style}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#737171]">No study style set yet.</p>
        )}
      </section>

      {/* About Section */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">About</h3>
        <div className="p-5 rounded-xl bg-[#1D1D22] border border-[#2A2D33]">
          <p className="text-sm text-[#9E9B9A] leading-relaxed">
            {bio || 'No bio added yet.'}
          </p>
        </div>
      </section>
    </div>
  );
}
