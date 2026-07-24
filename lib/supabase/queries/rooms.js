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

/**
 * Fetches a single study_rooms row by id selecting all actual schema columns.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} roomId
 */
export async function getRoom(supabase, roomId) {
  const { data, error } = await supabase
    .from('study_rooms')
    .select('id, name, description, subject, status, is_private, max_members, created_by, created_at, updated_at, difficulty, language, room_code')
    .eq('id', roomId)
    .single();

  return { data, error };
}

/**
 * Inserts a user into room_members if not already a member.
 * Checks for existing record first to prevent duplicate membership rows on page reload.
 * If the room's current status is not 'active' (e.g. 'closed' or 'archived'), it is
 * reactivated to 'active' — a room should be live again once someone joins it.
 *
 * Confirmed valid room_status enum values (from pg_enum): 'active', 'archived', 'closed'.
 *
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} roomId
 * @param {string} userId
 */
export async function joinRoom(supabase, roomId, userId) {
  if (!roomId || !userId) return { data: null, error: new Error('roomId and userId are required') };

  const { data: existing, error: checkErr } = await supabase
    .from('room_members')
    .select('*')
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .maybeSingle();

  if (checkErr) return { data: null, error: checkErr };

  if (existing) {
    // User is already a member — still ensure the room is active in case it was closed
    await supabase
      .from('study_rooms')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('id', roomId)
      .neq('status', 'active'); // no-op if already active
    return { data: existing, error: null };
  }

  // Insert the new membership row
  const { data, error } = await supabase
    .from('room_members')
    .insert({
      room_id: roomId,
      user_id: userId,
      role: 'member'
    })
    .select()
    .single();

  if (error && error.code === '23505') {
    // Unique constraint collision -> user is already member
    await supabase
      .from('study_rooms')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('id', roomId)
      .neq('status', 'active');
    return { data: { room_id: roomId, user_id: userId }, error: null };
  }

  if (!error) {
    // Reactivate room if it was closed or archived (someone is joining, so it should be live)
    await supabase
      .from('study_rooms')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('id', roomId)
      .neq('status', 'active'); // no-op if already active
  }

  return { data, error };
}

/**
 * Deletes a user's row from room_members.
 * After deleting, counts remaining members in the room.
 * If the count drops to 0, sets the room's status to 'closed'.
 *
 * Confirmed valid room_status enum values (from pg_enum): 'active', 'archived', 'closed'.
 * 'closed' is used (not 'archived') because the room ended due to all members leaving,
 * not due to an intentional owner action.
 *
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} roomId
 * @param {string} userId
 */
export async function leaveRoom(supabase, roomId, userId) {
  if (!roomId || !userId) return { data: null, error: new Error('roomId and userId are required') };

  // Step 1: Delete the membership row for this user
  const { data, error } = await supabase
    .from('room_members')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', userId);

  if (error) return { data, error };

  // Step 2: Count remaining members in this room
  const { count, error: countErr } = await supabase
    .from('room_members')
    .select('*', { count: 'exact', head: true })
    .eq('room_id', roomId);

  if (countErr) {
    // Non-fatal: the leave succeeded; just log and return
    console.error('[leaveRoom] Failed to count remaining members:', countErr.message);
    return { data, error: null };
  }

  // Step 3: If no members remain, mark the room as 'closed'
  if (count === 0) {
    const { error: updateErr } = await supabase
      .from('study_rooms')
      .update({ status: 'closed', updated_at: new Date().toISOString() })
      .eq('id', roomId);

    if (updateErr) {
      console.error('[leaveRoom] Failed to close empty room:', updateErr.message);
    }
  }

  return { data, error: null };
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

/**
 * Fetches room_messages for a room ordered by created_at ascending joined with profiles.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} roomId
 */
export async function getRoomMessages(supabase, roomId) {
  const { data, error } = await supabase
    .from('room_messages')
    .select('*, profiles(full_name, avatar_url)')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true });

  return { data, error };
}

/**
 * Inserts a new row into room_messages with room_id, sender_id, content, type, file_url.
 * Uses confirmed valid enum value 'text' for plain text messages.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} roomId
 * @param {string} senderId
 * @param {string} content
 * @param {string} type
 * @param {string|null} fileUrl
 */
export async function sendMessage(supabase, roomId, senderId, content, type = 'text', fileUrl = null) {
  if (!content || !content.trim()) return { data: null, error: new Error('Message content cannot be empty') };

  const { data, error } = await supabase
    .from('room_messages')
    .insert({
      room_id: roomId,
      sender_id: senderId,
      content: content.trim(),
      type: type || 'text',
      file_url: fileUrl || null
    })
    .select('*, profiles(full_name, avatar_url)')
    .single();

  return { data, error };
}
