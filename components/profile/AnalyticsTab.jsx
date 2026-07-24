"use client";

import React, { useState, useEffect } from 'react';
import { getSubjectBreakdown, getTopicScores, getWeeklyHoursByWeek } from '@/app/actions/profile-analytics';

export default function AnalyticsTab() {
  const [loading, setLoading] = useState(true);
  const [weeklyHours, setWeeklyHours] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [strongest, setStrongest] = useState([]);
  const [needsReview, setNeedsReview] = useState([]);

  useEffect(() => {
    async function fetchAll() {
      try {
        const [weeklyRes, subjectRes, topicRes] = await Promise.all([
          getWeeklyHoursByWeek(4),
          getSubjectBreakdown(),
          getTopicScores(),
        ]);

        if (weeklyRes?.data) setWeeklyHours(weeklyRes.data);
        if (subjectRes?.data) setSubjects(subjectRes.data);
        if (topicRes?.data) {
          setStrongest(topicRes.data.strongest || []);
          setNeedsReview(topicRes.data.needsReview || []);
        }
      } catch (e) {
        console.error('[AnalyticsTab] fetch error:', e);
      } finally {
        setLoading(false);
      }
    }
    fetchAll();
  }, []);

  const maxHours = weeklyHours.length > 0 ? Math.max(...weeklyHours, 0.01) : 0.01;

  if (loading) {
    return (
      <div className="space-y-10">
        <section>
          <div className="h-4 w-48 bg-[#1D1D22] rounded animate-pulse mb-4" />
          <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22] h-40 animate-pulse" />
        </section>
        <section>
          <div className="h-4 w-40 bg-[#1D1D22] rounded animate-pulse mb-4" />
          <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22] h-28 animate-pulse" />
        </section>
        <section>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="h-28 bg-[#1D1D22] rounded-xl animate-pulse" />
            <div className="h-28 bg-[#1D1D22] rounded-xl animate-pulse" />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Weekly Sparkline */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Study Hours (Last 4 Weeks)</h3>
        <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22]">
          {weeklyHours.length === 0 || weeklyHours.every(h => h === 0) ? (
            <p className="text-sm text-[#737171] text-center py-4">No study sessions recorded yet.</p>
          ) : (
            <div className="flex items-end gap-4 h-32">
              {weeklyHours.map((hours, i) => {
                const heightPercent = (hours / maxHours) * 100;
                return (
                  <div key={i} className="flex-1 flex flex-col justify-end items-center gap-2 group">
                    <div className="w-full relative bg-[#0D0F12] rounded-t-sm max-w-[40px]">
                      <div
                        className="w-full bg-[#B36357] rounded-t-sm transition-all duration-500"
                        style={{ height: `${heightPercent}%` }}
                      />
                      {/* Tooltip on hover */}
                      <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-[#2A2D33] text-[#FDFDFD] text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                        {hours} hrs
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-[#737171]">Week {i + 1}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Subject Breakdown */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">Subject Breakdown</h3>
        <div className="space-y-4 p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22]">
          {subjects.length === 0 ? (
            <p className="text-sm text-[#737171] text-center py-2">No subject data recorded yet.</p>
          ) : (
            subjects.map(subject => (
              <div key={subject.name} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-[#FDFDFD]">{subject.name}</span>
                  <span className="text-[#9E9B9A]">{subject.percent}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#0D0F12] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${subject.color}`}
                    style={{ width: `${subject.percent}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Strongest / Weakest Topics */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171]">Strongest Topics</h3>
            <div className="p-4 rounded-xl border border-[#22C55E]/20 bg-[#22C55E]/5 space-y-2">
              {strongest.length === 0 ? (
                <p className="text-xs text-[#737171]">No topic data yet.</p>
              ) : (
                strongest.map((t) => (
                  <div key={`${t.subject}-${t.topic}`} className="flex justify-between text-xs">
                    <span className="font-semibold text-[#FDFDFD]">{t.topic}</span>
                    <span className="text-[#22C55E] font-bold">{t.score_percentage}%</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171]">Needs Review</h3>
            <div className="p-4 rounded-xl border border-[#C15B4E]/20 bg-[#C15B4E]/5 space-y-2">
              {needsReview.length === 0 ? (
                <p className="text-xs text-[#737171]">No topic data yet.</p>
              ) : (
                needsReview.map((t) => (
                  <div key={`${t.subject}-${t.topic}`} className="flex justify-between text-xs">
                    <span className="font-semibold text-[#FDFDFD]">{t.topic}</span>
                    <span className="text-[#C15B4E] font-bold">{t.score_percentage}%</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
