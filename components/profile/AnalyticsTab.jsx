"use client";

import React, { useState, useEffect } from 'react';
import { getSubjectBreakdown, getTopicScores, getWeeklyHoursByWeek } from '@/app/actions/profile-analytics';

export default function AnalyticsTab({ userId = null }) {
  const [loading, setLoading] = useState(true);
  const [weeklyHours, setWeeklyHours] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [strongest, setStrongest] = useState([]);
  const [needsReview, setNeedsReview] = useState([]);

  useEffect(() => {
    async function fetchAll() {
      try {
        const [weeklyRes, subjectRes, topicRes] = await Promise.all([
          getWeeklyHoursByWeek(4, userId),
          getSubjectBreakdown(userId),
          getTopicScores(userId),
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
  }, [userId]);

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
      {/* Weekly Hours Bar Chart */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">
          Weekly Study Hours
        </h3>
        <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22]">
          {weeklyHours.length > 0 ? (
            <div className="flex items-end justify-between gap-4 h-36 pt-4">
              {weeklyHours.map((h, i) => {
                const heightPercent = Math.max(12, Math.round((h / maxHours) * 100));
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                    <span className="text-[10px] font-bold text-[#9E9B9A] group-hover:text-[#FDFDFD]">
                      {h}h
                    </span>
                    <div className="w-full max-w-[48px] bg-[#0D0F12] rounded-lg h-24 flex items-end p-1">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className="w-full bg-[#B36357] group-hover:bg-[#C96C5E] rounded-md transition-all duration-300"
                      />
                    </div>
                    <span className="text-[10px] font-medium text-[#737171]">
                      Week {i + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#737171] text-center py-6">
              No weekly study data available yet.
            </p>
          )}
        </div>
      </section>

      {/* Subject Distribution */}
      <section>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171] mb-4">
          Subject Breakdown
        </h3>
        <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22]">
          {subjects.length > 0 ? (
            <div className="space-y-4">
              {subjects.map((s) => (
                <div key={s.name} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-[#FDFDFD]">{s.name}</span>
                    <span className="text-[#9E9B9A]">{s.percent}%</span>
                  </div>
                  <div className="w-full bg-[#0D0F12] h-2.5 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${s.percent}%` }}
                      className={`h-full ${s.color || 'bg-[#B36357]'} rounded-full transition-all duration-500`}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#737171] text-center py-6">
              No subject study logs yet.
            </p>
          )}
        </div>
      </section>

      {/* Strengths & Weaknesses */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl border border-[#2A2D33] bg-[#1D1D22]">
          <h4 className="text-xs font-bold text-[#22C55E] uppercase tracking-wider mb-3">
            Strongest Topics
          </h4>
          {strongest.length > 0 ? (
            <ul className="space-y-2">
              {strongest.map((t, idx) => (
                <li key={idx} className="flex justify-between text-xs">
                  <span className="text-[#FDFDFD]">{t.topic}</span>
                  <span className="font-bold text-[#22C55E]">{t.score_percentage}%</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#737171]">Complete quizzes to identify strong topics.</p>
          )}
        </div>

        <div className="p-5 rounded-xl border border-[#2A2D33] bg-[#1D1D22]">
          <h4 className="text-xs font-bold text-[#D9A441] uppercase tracking-wider mb-3">
            Needs Review
          </h4>
          {needsReview.length > 0 ? (
            <ul className="space-y-2">
              {needsReview.map((t, idx) => (
                <li key={idx} className="flex justify-between text-xs">
                  <span className="text-[#FDFDFD]">{t.topic}</span>
                  <span className="font-bold text-[#D9A441]">{t.score_percentage}%</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#737171]">No review topics identified.</p>
          )}
        </div>
      </section>
    </div>
  );
}
