/**
 * Study rooms data-fetching utilities.
 * These are plain async functions (NOT Server Actions) that use the
 * server-side Supabase client. Call them only from Server Components.
 */

/**
 * Normalises a raw study_rooms row (+ joined data) into the shape the UI expects.
 */
export function normaliseRoom(row, userRoomTimes = {}) {
  const members = row.room_members ?? [];
  const hostMember = members.find((m) => m.role === 'host');
  const hostProfile = hostMember?.profiles ?? {};

  const participants = members.slice(0, 5).map((m) => ({
    id: m.user_id,
    avatar:
      m.profiles?.avatar_url ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(m.profiles?.full_name || 'U')}&background=B36357&color=fff&size=64`,
  }));

  const userSpentTime = userRoomTimes[row.id] || '00:00:00';

  return {
    id: row.id,
    name: row.name,
    subject: row.subject || '',
    description: row.description || '',
    host: {
      name: hostProfile.full_name || 'Host',
      avatar:
        hostProfile.avatar_url ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(hostProfile.full_name || 'H')}&background=B36357&color=fff&size=64`,
    },
    participants,
    currentMembers: row.member_count ?? members.length,
    maxMembers: row.max_members || 10,
    isMember: members.some((member) => member.user_id === row.viewer_user_id),
    isLive: row.status === 'active',
    isPrivate: row.is_private ?? false,
    difficulty: row.difficulty || 'Medium',
    language: row.language || 'English',
    timer: userSpentTime,
    userSpentTime: userSpentTime,
    startTime: row.status !== 'active' ? 'Upcoming' : null,
    createdLabel: row.created_at
      ? new Date(row.created_at).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '',
    status: row.status,
    created_at: row.created_at,
    created_by: row.created_by,
    _members: members,
  };
}

const ROOM_SELECT = `
  id, name, description, subject, status, is_private, max_members,
  created_by, created_at, updated_at, difficulty, language,
  room_members (
    user_id, role,
    profiles ( full_name, avatar_url )
  )
`;

/**
 * Returns user's total study time per room as a formatted map { roomId: 'HH:MM:SS' }
 */
export async function getUserRoomTimes(supabase, userId) {
  if (!userId) return {};
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const { data: sessions, error } = await supabase
    .from('study_sessions')
    .select('room_id, duration_seconds, started_at, ended_at')
    .eq('user_id', userId)
    .gte('started_at', sevenDaysAgo.toISOString());

  if (error || !sessions) return {};

  const map = {};
  sessions.forEach((s) => {
    if (!s.room_id) return;
    let secs = s.duration_seconds || 0;
    if (!s.ended_at && s.started_at) {
      const elapsed = Math.floor((Date.now() - new Date(s.started_at).getTime()) / 1000);
      if (elapsed > 0) secs += elapsed;
    }
    map[s.room_id] = (map[s.room_id] || 0) + secs;
  });

  const formattedMap = {};
  Object.keys(map).forEach((rid) => {
    const totalSecs = map[rid];
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    formattedMap[rid] = [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
  });

  return formattedMap;
}

/**
 * Returns public active rooms, optionally filtered by subject.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {{ subject?: string, page?: number, limit?: number }} filters
 * @param {Record<string, string>} userRoomTimes
 */
export async function getPublicRooms(supabase, filters = {}, userRoomTimes = {}, viewerUserId = null) {
  const limit = Math.min(filters.limit || 100, 100);
  const page  = filters.page  || 1;
  const from  = (page - 1) * limit;
  const to    = from + limit - 1;

  let query = supabase
    .from('study_rooms')
    .select(ROOM_SELECT, { count: 'exact' })
    .eq('is_private', false)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters.subject && filters.subject !== 'All Subjects') {
    query = query.eq('subject', filters.subject);
  }

  const { data, error, count } = await query;
  if (error) return { data: null, error, count: 0 };
  if (!data?.length) return { data: [], error: null, count: count ?? 0 };
  const counts = await supabase.rpc('focusroom_public_room_counts', { p_rooms: data.map((room) => room.id) });
  if (counts.error) return { data: null, error: counts.error, count: 0 };
  const byRoom = new Map(counts.data.map((row) => [row.room_id, row.member_count]));
  let memberRoomIds = new Set();
  if (viewerUserId) {
    const membership = await supabase.from('room_members').select('room_id')
      .eq('user_id', viewerUserId).in('room_id', data.map((room) => room.id));
    if (membership.error) return { data: null, error: membership.error, count: 0 };
    memberRoomIds = new Set((membership.data || []).map((row) => row.room_id));
  }
  return {
    data: data.map((room) => ({
      ...normaliseRoom({ ...room, member_count: byRoom.get(room.id) }, userRoomTimes),
      isMember: memberRoomIds.has(room.id),
    })),
    error: null,
    count: count ?? 0,
  };
}

/**
 * Returns all rooms the given user is a member of, with their role.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} userId
 * @param {Record<string, string>} userRoomTimes
 */
export async function getMyRooms(supabase, userId, userRoomTimes = {}) {
  const { data, error } = await supabase
    .from('room_members')
    .select(`
      role,
      joined_at,
      study_rooms (
        ${ROOM_SELECT}
      )
    `)
    .eq('user_id', userId)
    .order('joined_at', { ascending: false });

  if (error) return { data: null, error };

  const rooms = (data || [])
    .map((row) => {
      if (!row.study_rooms) return null;
      const normalised = normaliseRoom(row.study_rooms, userRoomTimes);
      return { ...normalised, myRole: row.role, joinedAt: row.joined_at };
    })
    .filter(Boolean);

  return { data: rooms, error: null };
}

/**
 * Returns full details of a single room plus its member list.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} roomId
 */
export async function getRoomDetails(supabase, roomId) {
  const { data, error } = await supabase
    .from('study_rooms')
    .select(`
      id, name, description, subject, status, is_private, max_members,
      created_by, created_at, updated_at, difficulty, language,
      room_members (
        user_id, role, joined_at,
        profiles ( id, full_name, avatar_url, username )
      )
    `)
    .eq('id', roomId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return { data: null, error: { error: 'not_found', message: 'Room not found or access denied.' } };
    }
    return { data: null, error };
  }

  return { data: normaliseRoom(data), error: null };
}

/**
 * Fetches a single study_rooms row by id selecting all actual schema columns.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} roomId
 */
export async function getRoom(supabase, roomId) {
  const { data, error } = await supabase
    .from('study_rooms')
    .select('id, name, description, subject, status, is_private, max_members, created_by, created_at, updated_at, difficulty, language')
    .eq('id', roomId)
    .single();

  return { data, error };
}

/**
 * Fetches all room_members rows for a room joined with profiles table.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} roomId
 */
export async function getRoomMembers(supabase, roomId) {
  const { data, error } = await supabase
    .from('room_members')
    .select('*, profiles(id, full_name, avatar_url, username)')
    .eq('room_id', roomId)
    .order('joined_at', { ascending: true });

  return { data, error };
}
