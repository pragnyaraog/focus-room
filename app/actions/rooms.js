'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';

// ─── Internal helper ─────────────────────────────────────────────────────────

async function getAuthUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { user: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }
  return { user, error: null };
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

  const name = (params.name || '').trim();
  if (!name) return { data: null, error: { error: 'validation', message: 'Room name is required.' } };

  const maxMembers = Number(params.max_members);
  if (!maxMembers || maxMembers < 2) {
    return { data: null, error: { error: 'validation', message: 'Max members must be at least 2.' } };
  }

  // 3. Every insert into study_rooms MUST include created_by: user.id
  // 4. Verify that created_by is a UUID and matches the user ID
  const created_by = user.id;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!created_by || !uuidRegex.test(created_by)) {
    return { data: null, error: { error: 'validation', message: 'Invalid authenticated user UUID format.' } };
  }

  let roomCode = params.room_code ? params.room_code.trim().toUpperCase() : null;
  if (!roomCode) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    roomCode = '';
    for (let i = 0; i < 8; i++) {
      roomCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  }

  // 5. Remove any hardcoded IDs, mock users, or placeholder creator values (using user.id only).
  // 8. Verify the inserted object matches the current database schema exactly.
  // 9. If any required database column is missing from the insert, add it.
  const insertPayload = {
    name,
    description: (params.description || '').trim() || null,
    subject: params.subject || 'General',
    status: 'active',
    is_private: Boolean(params.is_private),
    max_members: maxMembers,
    created_by,
    difficulty: params.difficulty || 'Medium',
    language: params.language || 'English',
    room_code: roomCode,
  };

  // 7. Add temporary development logs before insert
  console.log("=== STUDY ROOM CREATION: DEVELOPMENT LOGS ===");
  console.log("Authenticated user:", JSON.stringify(user, null, 2));
  console.log("user.id:", user.id);
  console.log("generated room code:", roomCode);
  console.log("room_code inserted into Supabase:", insertPayload.room_code);
  console.log("Complete object being inserted:", JSON.stringify(insertPayload, null, 2));

  const response = await supabase
    .from('study_rooms')
    .insert(insertPayload)
    .select('id, room_code')
    .single();

  console.log("Supabase response:", JSON.stringify(response, null, 2));
  console.log("Supabase error:", JSON.stringify(response.error, null, 2));
  console.log("room_code returned after insert:", response.data ? response.data.room_code : 'null');
  console.log("=============================================");

  if (response.error) {
    return { data: null, error: { error: 'db_error', message: response.error.message } };
  }

  revalidatePath('/study-rooms');
  return { data: { id: response.data.id, room_code: response.data.room_code }, error: null };
}

// ─── joinRoom ────────────────────────────────────────────────────────────────

/**
 * Inserts a room_members row for the current user after checking authentication
 * and verifying membership existence.
 * @returns {{ data: object | null, error: object | null }}
 */
export async function joinRoom(roomId) {
  const supabase = await createClient();

  // 1. Get the authenticated user
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  // 2. If user is null: stop, return authentication error
  if (userError || !user) {
    console.error('[joinRoom] Auth error: User is null or unauthenticated.', userError);
    return {
      data: null,
      error: {
        error: 'not_authenticated',
        message: 'Authentication required. You must be signed in to join a room.',
      },
    };
  }

  // Temporary console logs for user.id and room.id
  console.log('=== JOIN ROOM: DEVELOPMENT LOGS ===');
  console.log('user.id:', user.id);
  console.log('room.id:', roomId);

  // 3. Check whether the user is already a member
  const { data: existingMember, error: checkError } = await supabase
    .from('room_members')
    .select('*')
    .eq('room_id', roomId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (checkError) {
    console.error('[joinRoom] Error checking existing membership:', checkError);
    return { data: null, error: { error: 'db_error', message: checkError.message } };
  }

  // 4. If already a member: do not insert again, return success
  if (existingMember) {
    console.log(`[joinRoom] User ${user.id} is already a member of room ${roomId}. Continuing to room.`);
    console.log('==================================');
    return { data: { roomId, userId: user.id, alreadyMember: true }, error: null };
  }

  // 5. Otherwise insert payload
  const insertPayload = {
    room_id: roomId,
    user_id: user.id,
    role: 'member',
  };

  console.log('insert payload:', JSON.stringify(insertPayload, null, 2));

  // 6. Wait until the insert succeeds
  const response = await supabase
    .from('room_members')
    .insert(insertPayload);

  console.log('insert response:', JSON.stringify(response, null, 2));
  console.log('insert error:', JSON.stringify(response.error, null, 2));
  console.log('==================================');

  if (response.error) {
    if (
      response.error.message?.startsWith('ROOM_FULL:') ||
      response.error.details?.startsWith('ROOM_FULL:')
    ) {
      return { data: null, error: { error: 'room_full', message: 'This room is full.' } };
    }
    if (response.error.code === '23505') {
      // Primary key / unique constraint collision -> user is already member
      return { data: { roomId, userId: user.id, alreadyMember: true }, error: null };
    }
    return { data: null, error: { error: 'db_error', message: response.error.message } };
  }

  revalidatePath('/study-rooms');
  return { data: { roomId, userId: user.id, alreadyMember: false }, error: null };
}

// ─── leaveRoom ───────────────────────────────────────────────────────────────

/**
 * Deletes the current user's room_members row.
 * After deletion, counts remaining members in the room.
 * If the count reaches 0 (the last person — host or member — has left),
 * the room's status is set to 'closed' so it no longer appears as LIVE.
 *
 * Confirmed valid room_status enum values: 'active', 'archived', 'closed'.
 * 'closed' is used because the session ended naturally (all members left),
 * as opposed to 'archived' which implies an intentional owner action.
 *
 * @returns {{ data: null, error: object | null }}
 */
export async function leaveRoom(roomId) {
  const supabase = await createClient();
  const { user, error: authErr } = await getAuthUser(supabase);
  
  console.log('=== LEAVE ROOM SERVER ACTION START ===');
  console.log('Authenticated user id:', user ? user.id : 'null');
  console.log('Room id:', roomId);
  console.log('Delete query payload: room_id =', roomId, ', user_id =', user ? user.id : 'null');

  if (authErr) {
    console.error('Authentication error:', authErr);
    console.log('=== LEAVE ROOM SERVER ACTION END ===');
    return { data: null, error: authErr };
  }

  // Step 1: Delete this user's membership row
  const deleteResponse = await supabase
    .from('room_members')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', user.id)
    .select();

  console.log('Delete response:', JSON.stringify(deleteResponse.data, null, 2));
  console.log('Delete error:', JSON.stringify(deleteResponse.error, null, 2));

  if (deleteResponse.error) {
    if (deleteResponse.error.message?.startsWith('LAST_HOST:') || deleteResponse.error.details?.startsWith('LAST_HOST:')) {
      console.log('=== LEAVE ROOM SERVER ACTION END (LAST_HOST ERROR) ===');
      return {
        data: null,
        error: {
          error: 'last_host',
          message: 'Transfer host role before leaving, or delete the room instead.',
        },
      };
    }
    console.log('=== LEAVE ROOM SERVER ACTION END (DB ERROR) ===');
    return { data: null, error: { error: 'db_error', message: deleteResponse.error.message } };
  }

  // Step 2: Count how many members remain in this room
  const { count, error: countErr } = await supabase
    .from('room_members')
    .select('*', { count: 'exact', head: true })
    .eq('room_id', roomId);

  console.log('Remaining member count:', countErr ? 'ERROR' : count);
  if (countErr) {
    console.error('Count error:', countErr.message);
  }

  // Step 3: If no members remain, mark the room as 'closed'
  if (!countErr && count === 0) {
    const updateResponse = await supabase
      .from('study_rooms')
      .update({ status: 'closed', updated_at: new Date().toISOString() })
      .eq('id', roomId)
      .select();

    console.log('Status update response:', JSON.stringify(updateResponse.data, null, 2));
    console.log('Status update error:', JSON.stringify(updateResponse.error, null, 2));
  }

  console.log('=== LEAVE ROOM SERVER ACTION END ===');

  revalidatePath('/study-rooms');
  return { data: null, error: null };
}



// ─── updateRoom ──────────────────────────────────────────────────────────────

/**
 * Updates allowed room fields. RLS ensures only hosts/creators can do this.
 * @returns {{ data: object | null, error: object | null }}
 */
export async function updateRoom(roomId, updates) {
  const supabase = await createClient();
  const { error: authErr } = await getAuthUser(supabase);
  if (authErr) return { data: null, error: authErr };

  const allowed = {};
  if (updates.name !== undefined)        allowed.name        = updates.name;
  if (updates.description !== undefined) allowed.description = updates.description;
  if (updates.subject !== undefined)     allowed.subject     = updates.subject;
  if (updates.is_private !== undefined)  allowed.is_private  = updates.is_private;
  if (updates.max_members !== undefined) allowed.max_members = Number(updates.max_members);
  if (updates.status !== undefined)      allowed.status      = updates.status;
  allowed.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from('study_rooms')
    .update(allowed)
    .eq('id', roomId)
    .select()
    .single();

  if (error) {
    if (error.code === '42501' || error.message?.toLowerCase().includes('policy')) {
      return { data: null, error: { error: 'not_authorized', message: 'You are not authorized to update this room.' } };
    }
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  revalidatePath('/study-rooms');
  return { data, error: null };
}

// ─── deleteRoom ──────────────────────────────────────────────────────────────

/**
 * Deletes a room. RLS ensures only the creator can delete.
 * @returns {{ data: null, error: object | null }}
 */
export async function deleteRoom(roomId) {
  const supabase = await createClient();
  const { error: authErr } = await getAuthUser(supabase);
  if (authErr) return { data: null, error: authErr };

  const { error } = await supabase
    .from('study_rooms')
    .delete()
    .eq('id', roomId);

  if (error) {
    if (error.code === '42501' || error.message?.toLowerCase().includes('policy')) {
      return { data: null, error: { error: 'not_authorized', message: 'You are not authorized to delete this room.' } };
    }
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  revalidatePath('/study-rooms');
  return { data: null, error: null };
}

// ─── joinRoomByCode ──────────────────────────────────────────────────────────

/**
 * Verifies a room code, joins the room using the existing joinRoom action,
 * and returns the roomId for redirection.
 *
 * @param {string} roomCode
 * @returns {{ data: { roomId: string } | null, error: object | null }}
 */
export async function joinRoomByCode(roomCode) {
  const cleanedCode = (roomCode || '').trim().toUpperCase();
  console.log('=== JOIN BY CODE: DEVELOPMENT LOGS ===');
  console.log('entered room code:', roomCode);
  console.log('trimmed room code:', (roomCode || '').trim());
  console.log('uppercase/lowercase converted code:', cleanedCode);
  console.log('room_code used by Join by Code:', cleanedCode);

  if (!cleanedCode) {
    console.log('=== JOIN BY CODE END (EMPTY CODE) ===');
    return { data: null, error: { error: 'validation', message: 'Room code is required.' } };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  console.log('=== JOIN BY CODE: AUTHENTICATION CHECK ===');
  console.log('auth.getUser() error:', authError);
  console.log('auth.uid():', user ? user.id : 'null');
  console.log('has valid authenticated session:', !!user);

  // Use the admin client to bypass SELECT RLS policies for private rooms
  // The service_role now has the proper DB grants.
  const adminSupabase = createAdminClient();
  const { data: room, error: findError } = await adminSupabase
    .from('study_rooms')
    .select('id, room_code, name, is_private')
    .eq('room_code', cleanedCode)
    .maybeSingle();

  console.log('Supabase findRoomByCode response data:', JSON.stringify(room, null, 2));
  console.log('Supabase findRoomByCode response error:', JSON.stringify(findError, null, 2));

  if (findError) {
    console.log('=== JOIN BY CODE END (DB ERROR) ===');
    return { data: null, error: { error: 'db_error', message: findError.message } };
  }

  if (!room) {
    console.log('=== JOIN BY CODE END (NOT FOUND) ===');
    return { data: null, error: { error: 'not_found', message: 'No room found with this code. Please check and try again.' } };
  }

  // Call the existing joinRoom server action to handle authorization, capacity checks, and insert
  const joinResult = await joinRoom(room.id);
  console.log('joinRoom server action response:', JSON.stringify(joinResult, null, 2));
  console.log('=== JOIN BY CODE END (SUCCESS) ===');

  if (joinResult.error) {
    return { data: null, error: joinResult.error };
  }

  return { data: { roomId: room.id }, error: null };
}

