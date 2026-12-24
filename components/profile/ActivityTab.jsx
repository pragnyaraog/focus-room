"use client";

import React, { useState, useEffect } from 'react';
import ActivityHeatmap from './ActivityHeatmap';
import RecentSessionRow from './RecentSessionRow';
import { getActivityHeatmap, getRecentSessions } from '@/app/actions/profile-analytics';

export default function ActivityTab({ userId = null }) {
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [dateMap, setDateMap] = useState({});
  const [totalSessions, setTotalSessions] = useState(0);
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    async function fetchHeatmap() {
      try {
        const { data } = await getActivityHeatmap(12, userId);
        if (data) {
          setDateMap(data.dateMap || {});
          setTotalSessions(data.totalSessions || 0);
        }
      } catch (e) {
        console.error('[ActivityTab] heatmap fetch error:', e);
      }
    }

    async function fetchSessions() {
      try {
        const { data } = await getRecentSessions(10, userId);
        if (data) {
          setSessions(data || []);
        }
      } catch (e) {
        console.error('[ActivityTab] sessions fetch error:', e);
      } finally {
        setLoadingSessions(false);
      }
    }

    fetchHeatmap();
    fetchSessions();
  }, [userId]);

  return (
    <div className="space-y-10">
      <section>
        <ActivityHeatmap
          dateMap={dateMap}
          totalSessions={totalSessions}
        />
      </section>

      {/* Render Recent Sessions section ONLY when there are active sessions available */}
      {loadingSessions ? (
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Recent Sessions</h3>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-[#1D1D22] border border-[#2A2D33] animate-pulse" />
            ))}
          </div>
        </section>
      ) : sessions.length > 0 ? (
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Recent Sessions</h3>
          <div className="space-y-3">
            {sessions.map((session) => (
              <RecentSessionRow
                key={session.id}
                date={session.date}
                subject={session.subject}
                duration={session.duration}
                partners={session.partners}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
