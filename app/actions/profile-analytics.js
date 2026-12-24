'use server';

import { createClient } from '@/lib/supabase/server';

// Helper to resolve user ID
async function resolveUserId(targetUserId, supabase) {
  if (targetUserId) return targetUserId;
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id || null;
}

// ─── getActivityHeatmap ───────────────────────────────────────────────────────
export async function getActivityHeatmap(months = 12, targetUserId = null) {
  const supabase = await createClient();
  const uid = await resolveUserId(targetUserId, supabase);

  if (!uid) {
    return { data: { dateMap: {}, totalSessions: 0 }, error: null };
  }

  const since = new Date();
  since.setMonth(since.getMonth() - months);

  const { data, error } = await supabase
    .from('study_sessions')
    .select('ended_at')
    .eq('user_id', uid)
    .not('ended_at', 'is', null)
    .gte('ended_at', since.toISOString());

  if (error) {
    console.error('[getActivityHeatmap]', error.message);
    return { data: { dateMap: {}, totalSessions: 0 }, error: null };
  }

  const dateMap = {};
  let totalSessions = 0;

  (data || []).forEach((session) => {
    const d = new Date(session.ended_at);
    const key = d.toISOString().slice(0, 10);
    dateMap[key] = (dateMap[key] || 0) + 1;
    totalSessions++;
  });

  return { data: { dateMap, totalSessions }, error: null };
}

// ─── getRecentSessions ────────────────────────────────────────────────────────
export async function getRecentSessions(limit = 10, targetUserId = null) {
  const supabase = await createClient();
  const uid = await resolveUserId(targetUserId, supabase);

  if (!uid) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('study_sessions')
    .select(`
      id,
      started_at,
      ended_at,
      duration_seconds,
      subject,
      room_id,
      study_rooms ( name )
    `)
    .eq('user_id', uid)
    .not('ended_at', 'is', null)
    .order('ended_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('[getRecentSessions]', error.message);
    return { data: [], error: null };
  }

  if (!data || data.length === 0) {
    return { data: [], error: null };
  }

  const roomIds = [...new Set(data.filter(s => s.room_id).map(s => s.room_id))];
  const partnerCounts = {};

  if (roomIds.length > 0) {
    const { data: membersData } = await supabase
      .from('room_members')
      .select('room_id, user_id')
      .in('room_id', roomIds);

    (membersData || []).forEach((m) => {
      if (m.user_id !== uid) {
        partnerCounts[m.room_id] = (partnerCounts[m.room_id] || 0) + 1;
      }
    });
  }

  const sessions = data.map((session) => {
    const endedDate = new Date(session.ended_at);
    const month = endedDate.toLocaleDateString('en-US', { month: 'short' });
    const day = String(endedDate.getDate());

    const durationSecs = session.duration_seconds || 0;
    const hours = Math.floor(durationSecs / 3600);
    const minutes = Math.floor((durationSecs % 3600) / 60);
    let duration = '';
    if (hours > 0 && minutes > 0) {
      duration = `${hours}h ${String(minutes).padStart(2, '0')}m`;
    } else if (hours > 0) {
      duration = `${hours}h`;
    } else {
      duration = `${minutes}m`;
    }

    const roomName = session.study_rooms?.name || null;
    const subjectLabel = session.subject || roomName || 'Study Session';
    const partnerCount = session.room_id ? (partnerCounts[session.room_id] || 0) : 0;
    const partners = Array.from({ length: partnerCount }, () => ({ initials: '?' }));

    return {
      id: session.id,
      date: { month, day },
      subject: subjectLabel,
      duration,
      partners,
    };
  });

  return { data: sessions, error: null };
}

// ─── getSubjectBreakdown ──────────────────────────────────────────────────────
export async function getSubjectBreakdown(targetUserId = null) {
  const subjectColors = [
    'bg-[#6366F1]',
    'bg-[#D9A441]',
    'bg-[#22C55E]',
    'bg-[#B36357]',
    'bg-[#60A5FA]',
    'bg-[#F472B6]',
  ];

  const supabase = await createClient();
  const uid = await resolveUserId(targetUserId, supabase);

  if (!uid) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('study_sessions')
    .select('subject, duration_seconds')
    .eq('user_id', uid)
    .not('ended_at', 'is', null)
    .not('subject', 'is', null);

  if (error) {
    console.error('[getSubjectBreakdown]', error.message);
    return { data: [], error: null };
  }

  if (!data || data.length === 0) {
    return { data: [], error: null };
  }

  const totals = {};
  let grandTotal = 0;

  data.forEach((session) => {
    const subj = session.subject;
    if (!subj) return;
    const dur = session.duration_seconds || 0;
    totals[subj] = (totals[subj] || 0) + dur;
    grandTotal += dur;
  });

  if (grandTotal === 0) {
    return { data: [], error: null };
  }

  const sorted = Object.entries(totals)
    .map(([name, seconds]) => ({
      name,
      percent: Math.round((seconds / grandTotal) * 100),
    }))
    .sort((a, b) => b.percent - a.percent);

  const withColors = sorted.map((item, i) => ({
    ...item,
    color: subjectColors[i % subjectColors.length],
  }));

  return { data: withColors, error: null };
}

// ─── getTopicScores ───────────────────────────────────────────────────────────
export async function getTopicScores(targetUserId = null) {
  const supabase = await createClient();
  const uid = await resolveUserId(targetUserId, supabase);

  if (!uid) {
    return { data: { strongest: [], needsReview: [] }, error: null };
  }

  const { data, error } = await supabase
    .from('topic_scores')
    .select('subject, topic, score_percentage')
    .eq('user_id', uid)
    .order('score_percentage', { ascending: false });

  if (error) {
    console.error('[getTopicScores]', error.message);
    return { data: { strongest: [], needsReview: [] }, error: null };
  }

  if (!data || data.length === 0) {
    return { data: { strongest: [], needsReview: [] }, error: null };
  }

  const strongest = data
    .filter((r) => r.score_percentage >= 75)
    .sort((a, b) => b.score_percentage - a.score_percentage);

  const needsReview = data
    .filter((r) => r.score_percentage < 75)
    .sort((a, b) => a.score_percentage - b.score_percentage);

  return { data: { strongest, needsReview }, error: null };
}

// ─── getFocusScore ────────────────────────────────────────────────────────────
export async function getFocusScore(targetUserId = null) {
  const supabase = await createClient();
  const uid = await resolveUserId(targetUserId, supabase);

  if (!uid) {
    return { data: null, error: null };
  }

  const { data, error } = await supabase
    .from('study_sessions')
    .select('duration_seconds, planned_duration_seconds')
    .eq('user_id', uid)
    .not('ended_at', 'is', null)
    .not('planned_duration_seconds', 'is', null)
    .gt('planned_duration_seconds', 0);

  if (error) {
    console.error('[getFocusScore]', error.message);
    return { data: null, error: null };
  }

  if (!data || data.length === 0) {
    return { data: null, error: null };
  }

  const ratios = data.map((s) =>
    Math.min((s.duration_seconds || 0) / s.planned_duration_seconds, 1.0)
  );

  const avg = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
  const score = Math.round(avg * 100);

  return { data: score, error: null };
}

// ─── getAchievements ──────────────────────────────────────────────────────────
export async function getAchievements(targetUserId = null) {
  const supabase = await createClient();
  const uid = await resolveUserId(targetUserId, supabase);

  if (!uid) {
    return { data: [], error: null };
  }

  const { data: allAchievements, error: achError } = await supabase
    .from('achievements')
    .select('id, code, title, description, icon, requirement_type, requirement_value, sort_order')
    .order('sort_order', { ascending: true });

  if (achError) {
    console.error('[getAchievements] achievements fetch error:', achError.message);
    return { data: [], error: null };
  }

  const { data: userAchievements, error: userAchError } = await supabase
    .from('user_achievements')
    .select('achievement_id, unlocked_at')
    .eq('user_id', uid);

  if (userAchError) {
    console.error('[getAchievements] user_achievements fetch error:', userAchError.message);
  }

  const unlockedSet = new Set((userAchievements || []).map((ua) => ua.achievement_id));

  const merged = (allAchievements || []).map((ach) => ({
    id: ach.id,
    code: ach.code,
    title: ach.title,
    description: ach.description,
    icon: ach.icon,
    sort_order: ach.sort_order,
    isLocked: !unlockedSet.has(ach.id),
  }));

  return { data: merged, error: null };
}

// ─── unlockAchievements ───────────────────────────────────────────────────────
export async function unlockAchievements() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { error } = await supabase.rpc('check_and_unlock_achievements', {
    target_user_id: user.id,
  });

  return { data: true, error: null };
}

// ─── getWeeklyHoursByWeek ─────────────────────────────────────────────────────
export async function getWeeklyHoursByWeek(weeks = 4, targetUserId = null) {
  const supabase = await createClient();
  const uid = await resolveUserId(targetUserId, supabase);

  if (!uid) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('study_sessions')
    .select('ended_at, duration_seconds')
    .eq('user_id', uid)
    .not('ended_at', 'is', null);

  if (error) {
    console.error('[getWeeklyHoursByWeek]', error.message);
    return { data: [], error: null };
  }

  const weeklyHours = Array.from({ length: weeks }, () => 0);
  const now = new Date();

  (data || []).forEach((session) => {
    const ended = new Date(session.ended_at);
    const diffDays = Math.floor((now - ended) / (1000 * 60 * 60 * 24));
    const weekIndex = Math.floor(diffDays / 7);

    if (weekIndex >= 0 && weekIndex < weeks) {
      const hours = (session.duration_seconds || 0) / 3600;
      weeklyHours[weeks - 1 - weekIndex] += hours;
    }
  });

  const formatted = weeklyHours.map((h) => parseFloat(h.toFixed(1)));
  return { data: formatted, error: null };
}
