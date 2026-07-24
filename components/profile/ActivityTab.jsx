"use client";

import React, { useState, useEffect } from 'react';
import ActivityHeatmap from './ActivityHeatmap';
import RecentSessionRow from './RecentSessionRow';
import { getActivityHeatmap, getRecentSessions } from '@/app/actions/profile-analytics';

export default function ActivityTab() {
  const [loadingHeatmap, setLoadingHeatmap] = useState(true);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [dateMap, setDateMap] = useState({});
  const [totalSessions, setTotalSessions] = useState(0);
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    async function fetchHeatmap() {
      try {
        const { data } = await getActivityHeatmap(12);
        if (data) {
          setDateMap(data.dateMap);
          setTotalSessions(data.totalSessions);
        }
      } catch (e) {
        console.error('[ActivityTab] heatmap fetch error:', e);
      } finally {
        setLoadingHeatmap(false);
      }
    }

    async function fetchSessions() {
      try {
        const { data } = await getRecentSessions(10);
        if (data) {
          setSessions(data);
        }
      } catch (e) {
        console.error('[ActivityTab] sessions fetch error:', e);
      } finally {
        setLoadingSessions(false);
      }
    }

    fetchHeatmap();
    fetchSessions();
  }, []);

  return (
    <div className="space-y-10">
      <section>
        <ActivityHeatmap
          dateMap={dateMap}
          totalSessions={totalSessions}
        />
      </section>

      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Recent Sessions</h3>
        {loadingSessions ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-[#1D1D22] border border-[#2A2D33] animate-pulse" />
            ))}
          </div>
        ) : sessions.length > 0 ? (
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
        ) : (
          <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22] text-center">
            <p className="text-sm text-[#737171]">No sessions yet — your activity will show up here.</p>
          </div>
        )}
      </section>
    </div>
  );
}
