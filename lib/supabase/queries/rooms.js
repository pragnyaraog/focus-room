/**
 * Study rooms data-fetching utilities.
 * These are plain async functions (NOT Server Actions) that use the
 * server-side Supabase client. Call them only from Server Components.
 */

/**
 * Normalises a raw study_rooms row (+ joined data) into the shape the UI expects.
 */
export function normaliseRoom(row) {
  const members = row.room_members ?? [];
  const hostMember = members.find((m) => m.role === 'host');
  const hostProfile = hostMember?.profiles ?? {};

  const participants = members.slice(0, 5).map((m) => ({
    id: m.user_id,
    avatar:
      m.profiles?.avatar_url ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(m.profiles?.full_name || 'U')}&background=B36357&color=fff&size=64`,
  }));

  return {
    id: row.id,
    name: row.name,
    subject: row.subject || 'General',
    description: row.description || '',
    host: {
      name: hostProfile.full_name || 'Host',
      avatar:
        hostProfile.avatar_url ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(hostProfile.full_name || 'H')}&background=B36357&color=fff&size=64`,
    },
    participants,
    currentMembers: members.length,
    maxMembers: row.max_members || 10,
    isLive: row.status === 'active',
    isPrivate: row.is_private ?? false,
    difficulty: row.difficulty || 'Medium',
    language: row.language || 'English',
    timer: row.status === 'active' ? '00:00:00' : null,
    startTime: row.status !== 'active' ? 'Upcoming' : null,
    aiMatch: 90,
    createdLabel: row.created_at
      ? new Date(row.created_at).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '',
    roomCode: row.room_code || '',
    status: row.status,
    created_at: row.created_at,
    created_by: row.created_by,
    _members: members,
  };
}

const ROOM_SELECT = `
  id, name, description, subject, status, is_private, max_members,
  created_by, created_at, updated_at, room_code, difficulty, language,
  room_members (
    user_id, role,
    profiles ( full_name, avatar_url )
  )
`;

/**
 * Returns public active rooms, optionally filtered by subject.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {{ subject?: string, page?: number, limit?: number }} filters
 */
export async function getPublicRooms(supabase, filters = {}) {
  const limit = filters.limit || 100;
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
  return { data: (data || []).map(normaliseRoom), error: null, count: count ?? 0 };
}

/**
 * Returns all rooms the given user is a member of, with their role.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} userId
 */
export async function getMyRooms(supabase, userId) {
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
      const normalised = normaliseRoom(row.study_rooms);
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
      created_by, created_at, updated_at, room_code, difficulty, language,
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
