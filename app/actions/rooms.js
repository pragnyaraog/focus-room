'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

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
    room_code: params.room_code || null,
  };

  // 7. Add temporary development logs before insert
  console.log("=== STUDY ROOM CREATION: DEVELOPMENT LOGS ===");
  console.log("Authenticated user:", JSON.stringify(user, null, 2));
  console.log("user.id:", user.id);
  console.log("Complete object being inserted:", JSON.stringify(insertPayload, null, 2));

  const response = await supabase
    .from('study_rooms')
    .insert(insertPayload)
    .select('id')
    .single();

  console.log("Supabase response:", JSON.stringify(response, null, 2));
  console.log("Supabase error:", JSON.stringify(response.error, null, 2));
  console.log("=============================================");

  if (response.error) {
    return { data: null, error: { error: 'db_error', message: response.error.message } };
  }

  revalidatePath('/study-rooms');
  return { data: { id: response.data.id }, error: null };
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
 * Translates the LAST_HOST trigger error into a clean object.
 * @returns {{ data: null, error: object | null }}
 */
export async function leaveRoom(roomId) {
  const supabase = await createClient();
  const { user, error: authErr } = await getAuthUser(supabase);
  if (authErr) return { data: null, error: authErr };

  const { error } = await supabase
    .from('room_members')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', user.id);

  if (error) {
    if (error.message?.startsWith('LAST_HOST:') || error.details?.startsWith('LAST_HOST:')) {
      return {
        data: null,
        error: {
          error: 'last_host',
          message: 'Transfer host role before leaving, or delete the room instead.',
        },
      };
    }
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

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
