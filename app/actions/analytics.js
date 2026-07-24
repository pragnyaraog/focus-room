'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

// ─── startStudySession ────────────────────────────────────────────────────────
/**
 * Inserts a row into study_sessions with started_at = now() for the current user.
 * Returns the session id.
 */
export async function startStudySession(roomId = null) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase
    .from('study_sessions')
    .insert({
      user_id: user.id,
      room_id: roomId || null,
      started_at: new Date().toISOString(),
      ended_at: null,
      duration_seconds: null
    })
    .select('id')
    .single();

  if (error) {
    console.error('[startStudySession]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  return { data: data.id, error: null };
}

// ─── endStudySession ──────────────────────────────────────────────────────────
/**
 * Updates the study session's ended_at to now() and calculates duration_seconds.
 * Calls record_daily_activity RPC function afterwards.
 */
export async function endStudySession(sessionId) {
  if (!sessionId) {
    return { data: null, error: { error: 'invalid_argument', message: 'Session ID is required.' } };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  // 1. Fetch started_at from the database
  const { data: session, error: fetchError } = await supabase
    .from('study_sessions')
    .select('started_at')
    .eq('id', sessionId)
    .eq('user_id', user.id)
    .single();

  if (fetchError || !session) {
    console.error('[endStudySession] Fetch error:', fetchError?.message);
    return { data: null, error: { error: 'not_found', message: 'Session not found.' } };
  }

  const endedAt = new Date();
  const startedAt = new Date(session.started_at);
  const durationSeconds = Math.max(0, Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000));

  // 2. Update ended_at and duration_seconds
  const { data: updatedSession, error: updateError } = await supabase
    .from('study_sessions')
    .update({
      ended_at: endedAt.toISOString(),
      duration_seconds: durationSeconds
    })
    .eq('id', sessionId)
    .eq('user_id', user.id)
    .select()
    .single();

  if (updateError) {
    console.error('[endStudySession] Update error:', updateError.message);
    return { data: null, error: { error: 'db_error', message: updateError.message } };
  }

  // 3. Call record_daily_activity RPC to update daily streaks
  const { error: rpcError } = await supabase.rpc('record_daily_activity', {
    target_user_id: user.id
  });

  if (rpcError) {
    console.error('[endStudySession] record_daily_activity RPC error:', rpcError.message);
  }

  // 4. Check and unlock any newly earned achievements
  const { error: achError } = await supabase.rpc('check_and_unlock_achievements', {
    target_user_id: user.id
  });

  if (achError) {
    console.error('[endStudySession] check_and_unlock_achievements RPC error:', achError.message);
  }

  revalidatePath('/dashboard');
  revalidatePath('/profile');
  return { data: updatedSession, error: null };
}

// ─── logAnalyticsEvent ────────────────────────────────────────────────────────
/**
 * Inserts a row into analytics_events for the current user.
 */
export async function logAnalyticsEvent(eventType, metadata = {}) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase
    .from('analytics_events')
    .insert({
      user_id: user.id,
      event_type: eventType,
      metadata: metadata,
      created_at: new Date().toISOString()
    })
    .select()
    .single();

  if (error) {
    console.error('[logAnalyticsEvent]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  return { data, error: null };
}

// ─── getStreak ────────────────────────────────────────────────────────────────
/**
 * Fetches the current user's row from study_streaks.
 */
export async function getStreak() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: { current_streak: 0, longest_streak: 0 }, error: null };
  }

  const { data, error } = await supabase
    .from('study_streaks')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    console.error('[getStreak]', error.message);
    return { data: { current_streak: 0, longest_streak: 0 }, error: null };
  }

  if (!data) {
    return { data: { current_streak: 0, longest_streak: 0 }, error: null };
  }

  return { data, error: null };
}

// ─── getWeeklyStudyTime ────────────────────────────────────────────────────────
/**
 * Sums duration_seconds from study_sessions in the last 7 days for the current user.
 * Returns human-friendly formats.
 */
export async function getWeeklyStudyTime() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: { formatted: '0.0', hours: 0, seconds: 0 }, error: null };
  }

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const { data, error } = await supabase
    .from('study_sessions')
    .select('duration_seconds')
    .eq('user_id', user.id)
    .gte('started_at', sevenDaysAgo.toISOString());

  if (error) {
    console.error('[getWeeklyStudyTime]', error.message);
    return { data: { formatted: '0.0', hours: 0, seconds: 0 }, error: null };
  }

  const totalSeconds = (data || []).reduce((acc, curr) => acc + (curr.duration_seconds || 0), 0);
  const totalHours = totalSeconds / 3600;

  return {
    data: {
      formatted: totalHours.toFixed(1),
      hours: totalHours,
      seconds: totalSeconds
    },
    error: null
  };
}

// ─── getDashboardStats ────────────────────────────────────────────────────────
/**
 * A combined fetch to minimize network roundtrips for the dashboard view.
 */
export async function getDashboardStats() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      data: {
        streak: 0,
        longestStreak: 0,
        weeklyStudyHours: '0.0',
        totalStudyHours: '0.0',
        totalSessions: 0,
        totalTasksCompleted: 0,
        totalRoomsJoined: 0
      },
      error: { error: 'not_authenticated', message: 'You must be signed in.' }
    };
  }

  // 1. Fetch Streak
  const { data: streakData } = await supabase
    .from('study_streaks')
    .select('current_streak, longest_streak')
    .eq('user_id', user.id)
    .maybeSingle();

  const streak = streakData?.current_streak || 0;
  const longestStreak = streakData?.longest_streak || 0;

  // 2. Fetch Weekly & Total Study Sessions
  const { data: sessionsData } = await supabase
    .from('study_sessions')
    .select('started_at, ended_at, duration_seconds')
    .eq('user_id', user.id);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  let weeklySeconds = 0;
  let totalSeconds = 0;
  let sessionsCount = 0;

  if (sessionsData) {
    sessionsData.forEach((s) => {
      if (s.ended_at) {
        sessionsCount++;
      }
      const dur = s.duration_seconds || 0;
      totalSeconds += dur;

      if (s.started_at && new Date(s.started_at) >= sevenDaysAgo) {
        weeklySeconds += dur;
      }
    });
  }

  // 3. Fetch Total Tasks Completed from study_tasks table (if exists, catch failure)
  let totalTasksCompleted = 0;
  try {
    const { count, error } = await supabase
      .from('study_tasks')
      .select('*', { count: 'exact', head: true })
      .eq('owner_id', user.id)
      .eq('is_completed', true);
    
    if (!error && count !== null) {
      totalTasksCompleted = count;
    }
  } catch (e) {
    console.log('[getDashboardStats] study_tasks table query failed or does not exist. Defaulting to 0.');
  }

  // 4. Fetch Total Rooms Joined from room_members
  let totalRoomsJoined = 0;
  const { count: roomsCount } = await supabase
    .from('room_members')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id);

  if (roomsCount !== null) {
    totalRoomsJoined = roomsCount;
  }

  return {
    data: {
      streak,
      longestStreak,
      weeklyStudyHours: (weeklySeconds / 3600).toFixed(1),
      totalStudyHours: (totalSeconds / 3600).toFixed(1),
      totalSessions: sessionsCount,
      totalTasksCompleted,
      totalRoomsJoined
    },
    error: null
  };
}

// ─── recordDailyActivityAction ───────────────────────────────────────────────
/**
 * Direct action to trigger record_daily_activity RPC (used on task completion)
 */
export async function recordDailyActivityAction() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { error } = await supabase.rpc('record_daily_activity', {
    target_user_id: user.id
  });

  if (error) {
    console.error('[recordDailyActivityAction] RPC error:', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  return { data: { success: true }, error: null };
}
