'use server';

import { createClient } from '@/lib/supabase/server';
import { getTasks } from '@/app/actions/tasks';
import { getEventsForRange } from '@/app/actions/calendar';
import { getStreak, getWeeklyStudyTime } from '@/app/actions/analytics';
import { getFocusScore } from '@/app/actions/profile-analytics';

function getRelativeTimeString(dateInput) {
  if (!dateInput) return 'recently';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return 'recently';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export async function getDashboardData() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  // 1. Global Live Session Count
  let globalActiveCount = null;
  try {
    const { data, error } = await supabase.rpc('get_global_active_session_count');
    if (!error && typeof data === 'number') globalActiveCount = data;
  } catch {
    // Live activity is optional.
  }

  // 2. Live Rooms (Public active rooms with members)
  let liveRooms = [];
  let partial = false;
  try {
    const { data: roomsData, error: roomsError } = await supabase
      .from('study_rooms')
      .select(`
        id,
        name,
        subject,
        description,
        difficulty,
        max_members,
        room_members (
          user_id,
          profiles ( full_name, avatar_url )
        )
      `)
      .eq('is_private', false)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(10);

    if (roomsError) partial = true;
    if (roomsData?.length) {
      const { data: counts } = await supabase.rpc('focusroom_public_room_counts', {
        p_rooms: roomsData.map((room) => room.id),
      });
      const memberCounts = new Map((counts || []).map((row) => [row.room_id, row.member_count]));
      liveRooms = roomsData.map((room) => {
        const members = room.room_members || [];
        const avatars = members
          .map((m) => m.profiles?.avatar_url)
          .filter(Boolean);

        let tags = [];
        if (room.description) {
          const match = room.description.match(/#(\w+)/g);
          if (match) tags = match.map((t) => t.replace('#', ''));
        }

        return {
          id: room.id,
          name: room.name,
          subject: room.subject || '',
          count: memberCounts.get(room.id) ?? members.length,
          maxMembers: room.max_members,
          isMember: members.some((member) => member.user_id === user.id),
          tags: tags.length > 0 ? tags : [],
          avatars,
        };
      });
    }
  } catch (e) {
    partial = true;
    console.error('[getDashboardData] live rooms error:', e);
  }

  // 3. Last Session
  let lastSession = null;
  try {
    const { data: lastSessionData, error } = await supabase
      .from('study_sessions')
      .select(`
        id,
        started_at,
        ended_at,
        subject,
        room_id,
        study_rooms ( name, subject )
      `)
      .eq('user_id', user.id)
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) partial = true;
    if (lastSessionData) {
      const subjectName = lastSessionData.subject || lastSessionData.study_rooms?.name || lastSessionData.study_rooms?.subject || '';
      lastSession = {
        id: lastSessionData.id,
        roomId: lastSessionData.room_id,
        name: subjectName,
        lastStudied: getRelativeTimeString(lastSessionData.ended_at || lastSessionData.started_at),
      };
    }
  } catch (e) {
    partial = true;
    console.error('[getDashboardData] last session error:', e);
  }

  // 4. Today's Goals (taken from calendar events scheduled for today + tasks due today)
  let todayTasks = [];
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).toISOString();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).toISOString();

    const [eventsRes, tasksRes] = await Promise.all([
      getEventsForRange(startOfToday, endOfToday),
      getTasks('today')
    ]);

    if (!eventsRes.success || !tasksRes.success) partial = true;
    const combinedMap = new Map();

    if (eventsRes.success && Array.isArray(eventsRes.events)) {
      eventsRes.events.forEach((evt) => {
        combinedMap.set(`evt-${evt.id}`, {
          id: evt.id,
          isCalendarEvent: true,
          title: evt.title || 'Scheduled Event',
          subject: evt.type === 'exam' ? 'Exam' : evt.type === 'room' ? 'Study Room' : 'Calendar',
          is_completed: Boolean(evt.completed || evt.is_completed),
          completed: Boolean(evt.completed || evt.is_completed),
        });
      });
    }

    if (tasksRes.success && Array.isArray(tasksRes.tasks)) {
      tasksRes.tasks.forEach((tsk) => {
        if (!combinedMap.has(`tsk-${tsk.id}`)) {
          combinedMap.set(`tsk-${tsk.id}`, {
            id: tsk.id,
            isCalendarEvent: false,
            title: tsk.title || 'Study Task',
            subject: tsk.subject || '',
            is_completed: Boolean(tsk.is_completed || tsk.completed),
            completed: Boolean(tsk.is_completed || tsk.completed),
          });
        }
      });
    }

    todayTasks = Array.from(combinedMap.values());
  } catch (e) {
    partial = true;
    console.error('[getDashboardData] today goals error:', e);
  }

  // 5. Continue Studying (User's top 3 recently studied subjects)
  let continueSubjects = [];
  try {
    const [{ data: sessions, error }, { data: memberships, error: membershipError }] = await Promise.all([
      supabase
      .from('study_sessions')
      .select('subject, started_at, room_id, study_rooms(difficulty)')
      .eq('user_id', user.id)
      .order('started_at', { ascending: false })
      .limit(30),
      supabase.from('room_members').select('joined_at, study_rooms(id,subject,difficulty,status)')
        .eq('user_id', user.id).order('joined_at', { ascending: false }).limit(100),
    ]);

    if (error || membershipError) partial = true;
    if (memberships?.length) {
      const lastStudiedByRoom = new Map();
      for (const session of sessions || []) {
        if (session.room_id && !lastStudiedByRoom.has(session.room_id)) {
          lastStudiedByRoom.set(session.room_id, session.started_at);
        }
      }
      const subjectMap = new Map();
      for (const membership of memberships) {
        const room = membership.study_rooms;
        if (!room || room.status !== 'active') continue;
        const subjName = room.subject?.trim();
        if (subjName && !subjectMap.has(subjName)) {
          subjectMap.set(subjName, {
            id: subjName,
            name: subjName,
            difficulty: room.difficulty || null,
            lastStudied: getRelativeTimeString(lastStudiedByRoom.get(room.id) || membership.joined_at),
            roomId: room.id,
          });
        }
      }
      continueSubjects = Array.from(subjectMap.values()).slice(0, 3);
    }
  } catch (e) {
    partial = true;
    console.error('[getDashboardData] continue subjects error:', e);
  }

  // 6. Upcoming Session
  let upcomingSession = null;
  try {
    const nowIso = new Date().toISOString();
    const farFutureIso = new Date(Date.now() + 30 * 86400000).toISOString();
    const eventsRes = await getEventsForRange(nowIso, farFutureIso);
    if (!eventsRes.success) partial = true;
    if (eventsRes.success && eventsRes.events && eventsRes.events.length > 0) {
      const nextEvent = eventsRes.events[0];
      
      let participantsCount = 1;
      let participantAvatars = [];
      if (nextEvent.room_id) {
        const { data: roomMembers } = await supabase
          .from('room_members')
          .select('profiles(avatar_url)')
          .eq('room_id', nextEvent.room_id);
        
        if (roomMembers) {
          participantsCount = roomMembers.length;
          participantAvatars = roomMembers
            .map((m) => m.profiles?.avatar_url)
            .filter(Boolean);
        }
      }

      const eventDate = new Date(nextEvent.start_time);
      const timeStr = eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      upcomingSession = {
        id: nextEvent.id,
        roomId: nextEvent.room_id,
        roomName: nextEvent.title,
        subject: nextEvent.subject || '',
        time: timeStr,
        participants: participantsCount,
        avatars: participantAvatars,
      };
    }
  } catch (e) {
    partial = true;
    console.error('[getDashboardData] upcoming session error:', e);
  }

  // 7. Recent Notes
  let recentNotes = [];
  try {
    const { data: notesData, error } = await supabase
      .from('notes')
      .select('id, title, subject, content, updated_at')
      .eq('owner_id', user.id)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
      .limit(3);

    if (error) partial = true;
    if (notesData) {
      recentNotes = notesData.map((n) => {
        let type = 'Note';
        if (n.title && n.title.toLowerCase().endsWith('.pdf')) {
          type = 'PDF';
        } else if (n.content && n.content.includes('[Document]')) {
          type = 'Doc';
        }

        return {
          id: n.id,
          title: n.title || 'Untitled Note',
          subject: n.subject || '',
          type,
          edited: getRelativeTimeString(n.updated_at),
        };
      });
    }
  } catch (e) {
    partial = true;
    console.error('[getDashboardData] recent notes error:', e);
  }

  // 8. This Week Stats
  let weeklyStudyHours = '0.0';
  let streak = 0;
  let longestStreak = 0;
  let focusScore = 0;

  try {
    const [weeklyRes, streakRes, focusRes] = await Promise.all([
      getWeeklyStudyTime(),
      getStreak(),
      getFocusScore(),
    ]);

    if (weeklyRes.data) weeklyStudyHours = weeklyRes.data.formatted;
    if (streakRes.data) {
      streak = streakRes.data.current_streak || 0;
      longestStreak = streakRes.data.longest_streak || 0;
    }
    if (focusRes.data !== null && focusRes.data !== undefined) {
      focusScore = focusRes.data;
    }
  } catch (e) {
    partial = true;
    console.error('[getDashboardData] weekly stats error:', e);
  }

  return {
    data: {
      globalActiveCount,
      partial,
      liveRooms,
      lastSession,
      todayTasks,
      continueSubjects,
      upcomingSession,
      recentNotes,
      weeklyStats: {
        weeklyStudyHours,
        streak,
        longestStreak,
        focusScore,
      },
    },
    error: null,
  };
}
