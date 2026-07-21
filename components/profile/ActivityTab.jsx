"use client";

import React from 'react';
import ActivityHeatmap from './ActivityHeatmap';
import RecentSessionRow from './RecentSessionRow';

const MOCK_SESSIONS = [
  {
    id: 1,
    date: { month: 'Aug', day: '14' },
    subject: 'Advanced Mechanics Review',
    duration: '2h 15m',
    partners: [{ initials: 'SR' }, { initials: 'NK' }]
  },
  {
    id: 2,
    date: { month: 'Aug', day: '12' },
    subject: 'Organic Chemistry: Mechanisms',
    duration: '1h 30m',
    partners: []
  },
  {
    id: 3,
    date: { month: 'Aug', day: '10' },
    subject: 'Calculus III Practice',
    duration: '45m',
    partners: [{ initials: 'JM' }]
  },
  {
    id: 4,
    date: { month: 'Aug', day: '08' },
    subject: 'Physics Mock Test #4',
    duration: '3h 00m',
    partners: []
  },
  {
    id: 5,
    date: { month: 'Aug', day: '05' },
    subject: 'Thermodynamics Discussion',
    duration: '1h 10m',
    partners: [{ initials: 'SR' }, { initials: 'NK' }, { initials: 'AL' }]
  }
];

export default function ActivityTab({ hasActivity = true }) {
  return (
    <div className="space-y-10">
      <section>
        <ActivityHeatmap hasActivity={hasActivity} />
      </section>

      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Recent Sessions</h3>
        {hasActivity ? (
          <div className="space-y-3">
            {MOCK_SESSIONS.map(session => (
              <RecentSessionRow 
                key={session.id}
                date={session.date}
                subject={session.subject}
                duration={session.duration}
                partners={session.partners}
              />
            ))}
          </div>
        ) : (
          <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22] text-center">
            <p className="text-sm text-[#737171]">No sessions yet — your activity will show up here.</p>
          </div>
        )}
      </section>
    </div>
  );
}
