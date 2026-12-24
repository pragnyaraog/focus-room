import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * GET /api/users/:userId/stats
 * Return overall user statistics: followersCount, followingCount, currentStreak, totalHours, sessions, avgFocusScore.
 */
export async function GET(request, context) {
  const params = await context.params;
  const userId = params?.userId;

  if (!userId) {
    return NextResponse.json(
      {
        followersCount: 0,
        followingCount: 0,
        currentStreak: 0,
        totalHours: 0,
        sessions: 0,
        avgFocusScore: null,
      },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  try {
    const [followersRes, followingRes, streakRes, sessionsRes, plannedSessionsRes] = await Promise.all([
      supabase
        .from('user_followers')
        .select('id', { count: 'exact', head: true })
        .eq('following_id', userId),
      supabase
        .from('user_followers')
        .select('id', { count: 'exact', head: true })
        .eq('follower_id', userId),
      supabase
        .from('study_streaks')
        .select('current_streak')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('study_sessions')
        .select('started_at, ended_at, duration_seconds')
        .eq('user_id', userId),
      supabase
        .from('study_sessions')
        .select('duration_seconds, planned_duration_seconds')
        .eq('user_id', userId)
        .not('ended_at', 'is', null)
        .not('planned_duration_seconds', 'is', null)
        .gt('planned_duration_seconds', 0),
    ]);

    const followersCount = followersRes.count || 0;
    const followingCount = followingRes.count || 0;
    const currentStreak = streakRes.data?.current_streak || 0;

    let totalSeconds = 0;
    let sessionsCount = 0;

    if (sessionsRes.data) {
      sessionsRes.data.forEach((s) => {
        let dur = s.duration_seconds || 0;
        if (!s.ended_at && s.started_at) {
          const elapsed = Math.floor((Date.now() - new Date(s.started_at).getTime()) / 1000);
          if (elapsed > 0) dur += elapsed;
        }
        totalSeconds += dur;
        if (s.ended_at || s.started_at) {
          sessionsCount++;
        }
      });
    }

    const totalHours = parseFloat((totalSeconds / 3600).toFixed(1));

    let avgFocusScore = null;
    if (plannedSessionsRes.data && plannedSessionsRes.data.length > 0) {
      const ratios = plannedSessionsRes.data.map((s) =>
        Math.min((s.duration_seconds || 0) / s.planned_duration_seconds, 1.0)
      );
      const avg = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
      avgFocusScore = Math.round(avg * 100);
    }

    return NextResponse.json({
      followersCount,
      followingCount,
      currentStreak,
      totalHours,
      sessions: sessionsCount,
      avgFocusScore,
    });
  } catch (err) {
    console.error('[GET /api/users/[userId]/stats] Exception:', err);
    return NextResponse.json(
      {
        followersCount: 0,
        followingCount: 0,
        currentStreak: 0,
        totalHours: 0,
        sessions: 0,
        avgFocusScore: null,
      },
      { status: 500 }
    );
  }
}
