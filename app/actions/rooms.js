'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { AccessError, isUuid, requireActiveRoom, requireUser, safeError } from '@/lib/security/access';
import { reserveQuota } from '@/lib/security/quota';
import { generateRoomCode } from '@/lib/security/room-code';
import { normaliseRoom } from '@/lib/supabase/queries/rooms';

// ─── Internal helper ─────────────────────────────────────────────────────────

async function getAuthUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { user: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }
  return { user, error: null };
}

async function requireRoomAssurance(supabase) {
  const { data, error } = await supabase.rpc('focusroom_aal_allowed');
  if (error || data !== true) throw new AccessError(403, 'Complete the required account verification before joining a room.');
}

// ─── createRoom ──────────────────────────────────────────────────────────────

/**
 * Inserts a new study_rooms row. The DB trigger automatically inserts a
 * room_members row for the creator with role 'host'.
 * @returns {{ data: { id: string } | null, error: object | null }}
 */
export async function createRoom(params) {
  const supabase = await createClient();
  
  // 1. Get the authenticated Supabase user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  // 2. If user is null: stop the request, show an auth error, never attempt the insert.
  if (userError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'Authentication required. You must be signed in to create a study room.' } };
  }

  const { data: aalAllowed, error: aalError } = await supabase.rpc('focusroom_aal_allowed');
  if (aalError || !aalAllowed) {
    return { data: null, error: { error: 'mfa_required', message: 'Complete the required account verification before creating a room.' } };
  }

  const name = typeof params?.name === 'string' ? params.name.trim() : '';
  if (!name) return { data: null, error: { error: 'validation', message: 'Room name is required.' } };

  const maxMembers = Number(params.max_members);
  if (!Number.isSafeInteger(maxMembers) || maxMembers < 2) {
    return { data: null, error: { error: 'validation', message: 'Max members must be at least 2.' } };
  }
  const subject = params?.subject === undefined ? '' : typeof params.subject === 'string' ? params.subject.trim() : null;
  if (subject === null || subject.length > 100) {
    return { data: null, error: { error: 'validation', message: 'Subject must be at most 100 characters.' } };
  }

  // 3. Every insert into study_rooms MUST include created_by: user.id
  // 4. Verify that created_by is a UUID and matches the user ID
  const created_by = user.id;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!created_by || !uuidRegex.test(created_by)) {
    return { data: null, error: { error: 'validation', message: 'Invalid authenticated user UUID format.' } };
  }

  const roomCode = generateRoomCode();
  const insertPayload = {
    name,
    description: typeof params.description === 'string' ? params.description.trim() || null : null,
    subject,
    status: 'active',
    is_private: Boolean(params.is_private),
    max_members: maxMembers,
    created_by,
    difficulty: params.difficulty || 'Medium',
    language: params.language || 'English',
    room_code: roomCode,
  };

  const response = await createAdminClient()
    .from('study_rooms')
    .insert(insertPayload)
    .select('id')
    .single();

  if (response.error) {
    return { data: null, error: { error: 'db_error', message: 'Could not create the room.' } };
  }

  revalidatePath('/study-rooms');
  return { data: { id: response.data.id }, error: null };
}

function admissionFailure(error) {
  const code = { 400: 'validation', 401: 'not_authenticated', 403: 'not_authorized',
    404: 'not_found', 409: 'room_full', 429: 'rate_limited', 503: 'unavailable' }[error?.status] || 'unavailable';
  return { data: null, error: { error: code, message: safeError(error, 'Room admission is temporarily unavailable.') } };
}

async function admitRoom(userId, roomId, roomCode = null) {
  const { data, error } = await createAdminClient().rpc('admit_focusroom_member', {
    p_actor: userId,
    p_room_id: roomId,
    p_code: roomCode,
  }).abortSignal(AbortSignal.timeout(5000));

  if (error) throw new AccessError(503, 'Room admission is temporarily unavailable.');
  if (data?.status === 'full') throw new AccessError(409, 'This room is full.');
  if (data?.status === 'denied') {
    throw roomCode
      ? new AccessError(404, 'No room found with this code.')
      : new AccessError(403, 'Room unavailable or an invitation code is required.');
  }
  if (data?.status !== 'admitted' || !isUuid(data.room_id)) {
    throw new AccessError(503, 'Room admission is temporarily unavailable.');
  }
  return { data: { roomId: data.room_id }, error: null };
}

export async function joinRoom(roomId) {
  try {
    const supabase = await createClient();
    const user = await requireUser(supabase);
    await requireRoomAssurance(supabase);
    if (!isUuid(roomId)) throw new AccessError(400, 'Invalid room ID.');

    try {
      await requireActiveRoom(supabase, user.id, roomId);
      return await admitRoom(user.id, roomId);
    } catch (error) {
      if (!(error instanceof AccessError) || error.status !== 403) throw error;
    }

    // The admission procedure performs the final private invite, room state,
    // and locked capacity checks. Calling it for every nonmember avoids a
    // visibility probe that would hide a valid friend invitation.
    return await admitRoom(user.id, roomId);
  } catch (error) {
    return admissionFailure(error);
  }
}

export async function joinRoomByCode(roomCode) {
  try {
    const supabase = await createClient();
    const user = await requireUser(supabase);
    await requireRoomAssurance(supabase);
    if (typeof roomCode !== 'string' || roomCode.length > 32) throw new AccessError(400, 'Invalid room code.');
    const code = roomCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6,8}$/.test(code)) throw new AccessError(400, 'Invalid room code.');
    await reserveQuota(user.id, 'room_code');
    return await admitRoom(user.id, null, code);
  } catch (error) {
    return admissionFailure(error);
  }
}

export async function getRoomInviteCode(roomId) {
  try {
    const supabase = await createClient();
    const user = await requireUser(supabase);
    const room = await requireActiveRoom(supabase, user.id, roomId);
    if (room.created_by !== user.id) throw new AccessError(403, 'Only the room owner can view the invite code.');
    const { data, error } = await supabase.rpc('get_focusroom_invite_code', { p_room_id: roomId });
    if (error || !data) throw new AccessError(503, 'Invite code is unavailable.');
    return { data, error: null };
  } catch (error) {
    return admissionFailure(error);
  }
}

// ─── getMyJoinedRoomsAction ───────────────────────────────────────────

/**
 * Returns the logged-in user's recently visited rooms ordered by most recent session.
 * Uses study_sessions (not room_members) so rooms remain visible even after leaving.
 */
export async function getMyJoinedRoomsAction() {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();

  if (authErr || !user) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('study_sessions')
    .select(`
      room_id,
      started_at,
      study_rooms (
        id, name, description, subject, status, is_private, max_members,
        created_by, created_at, updated_at, difficulty, language,
        room_members ( user_id, role, profiles ( full_name, avatar_url ) )
      )
    `)
    .eq('user_id', user.id)
    .not('room_id', 'is', null)
    .order('started_at', { ascending: false })
    .limit(50);

  if (error || !data) return { data: [], error: error?.message };

  // Deduplicate by room_id — keep the most recent active room the user can see.
  const seen = new Set();
  const recentRows = [];
  for (const row of data) {
    if (!row.study_rooms || row.study_rooms.status !== 'active' || seen.has(row.room_id)) continue;
    seen.add(row.room_id);
    recentRows.push(row);
    if (recentRows.length >= 5) break;
  }
  if (!recentRows.length) return { data: [], error: null };
  const ids = recentRows.map((row) => row.room_id);
  const [publicCounts, memberCounts] = await Promise.all([
    supabase.rpc('focusroom_public_room_counts', { p_rooms: ids.filter((id) => {
      const room = recentRows.find((row) => row.room_id === id)?.study_rooms;
      return room && !room.is_private;
    }) }),
    supabase.rpc('focusroom_member_room_counts', { p_rooms: ids }),
  ]);
  if (publicCounts.error || memberCounts.error) return { data: [], error: 'Room member counts are temporarily unavailable.' };
  const counts = new Map([...(publicCounts.data || []), ...(memberCounts.data || [])].map((row) => [row.room_id, row.member_count]));
  const memberIds = new Set((memberCounts.data || []).map((row) => row.room_id));
  const rooms = recentRows.map((row) => {
    const room = row.study_rooms;
    return {
      ...normaliseRoom({ ...room, member_count: counts.get(room.id) }),
      isMember: memberIds.has(room.id),
      joinedAt: row.started_at,
      lastJoined: row.started_at
        ? new Date(row.started_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
        : 'Recently',
    };
  });

  return { data: rooms, error: null };
}

export async function getInviteableRooms() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: [], error: 'Sign in required.' };
  const { data, error } = await supabase.from('room_members').select('study_rooms(id,name,status)')
    .eq('user_id', user.id).limit(50);
  if (error) return { data: [], error: 'Could not load your rooms.' };
  return { data: (data || []).map((row) => row.study_rooms).filter((room) => room?.status === 'active'), error: null };
}

export async function getPublicRoomMemberCounts(roomIds) {
  const ids = Array.isArray(roomIds) ? [...new Set(roomIds.filter(isUuid))].slice(0, 100) : [];
  if (!ids.length) return { data: [], error: null };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: [], error: 'Sign in required.' };
  const { data, error } = await supabase.rpc('focusroom_public_room_counts', { p_rooms: ids });
  return error ? { data: [], error: 'Room counts are temporarily unavailable.' } : { data: data || [], error: null };
}

export async function leaveRoom(roomId) {
  const supabase = await createClient();
  const { error: authError } = await getAuthUser(supabase);
  if (authError) return { data: null, error: authError };

  const { data, error } = await supabase.rpc('leave_focusroom', { p_room_id: roomId });
  if (error || !['left', 'absent', 'last_host'].includes(data)) {
    return { data: null, error: { error: 'db_error', message: 'Could not leave the room.' } };
  }
  if (data === 'last_host') {
    return { data: null, error: { error: 'last_host', message: 'Close the room before leaving while other members remain.' } };
  }
  revalidatePath('/study-rooms');
  return { data: null, error: null };
}

export async function updateRoom(roomId, updates) {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthUser(supabase);
  if (authError) return { data: null, error: authError };

  const metadata = Object.fromEntries(
    ['name', 'description', 'subject', 'is_private'].filter((key) => updates[key] !== undefined)
      .map((key) => [key, updates[key]])
  );
  const lifecycle = updates.status !== undefined || updates.max_members !== undefined;
  if (lifecycle && (Object.keys(metadata).length ||
      (updates.status !== undefined && updates.max_members !== undefined) ||
      (updates.status !== undefined && updates.status !== 'closed'))) {
    return { data: null, error: { error: 'validation', message: 'Submit closure or capacity changes separately.' } };
  }

  if (lifecycle) {
    const { error } = await supabase.rpc('manage_focusroom', {
      p_room_id: roomId,
      p_action: updates.status === 'closed' ? 'close' : 'capacity',
      p_capacity: updates.max_members === undefined ? null : Number(updates.max_members),
    });
    if (error) return { data: null, error: { error: 'db_error', message: 'Could not update the room lifecycle.' } };
  }

  const rooms = supabase.from('study_rooms');
  const columns = 'id, name, description, subject, is_private, max_members, status';
  const query = Object.keys(metadata).length ? rooms.update(metadata).select(columns) : rooms.select(columns);
  const { data, error } = await query.eq('id', roomId).eq('created_by', user.id).single();
  if (error) return { data: null, error: { error: 'db_error', message: 'Could not update the room.' } };

  revalidatePath('/study-rooms');
  return { data, error: null };
}

export async function deleteRoom(roomId) {
  return updateRoom(roomId, { status: 'closed' });
}
