'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { isUuid } from '@/lib/security/access';

async function ownsNote(supabase, noteId, userId) {
  if (!isUuid(noteId)) return false;
  const { data, error } = await supabase.from('notes').select('id')
    .eq('id', noteId).eq('owner_id', userId).is('deleted_at', null).maybeSingle();
  return !error && Boolean(data);
}

const SHARE_DENIED = { data: null, error: { error: 'not_authorized', message: 'Only the note owner can manage sharing.' } };


// ─── getMyNotes ──────────────────────────────────────────────────────────────
/**
 * Fetch all non-deleted notes for the authenticated user.
 * Returns normalised notes sorted by pinned first, then by updated_at desc.
 */
export async function getMyNotes() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .eq('owner_id', user.id)
    .is('deleted_at', null)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('[getMyNotes]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  // Import normaliseNote inline to avoid module boundary issues
  const { normaliseNote } = await import('@/lib/supabase/queries/notes');
  return { data: (data || []).map(normaliseNote), error: null };
}

// ─── createNote ──────────────────────────────────────────────────────────────
/**
 * Insert a new blank note owned by the authenticated user.
 * Returns the normalised note for immediate use by the UI.
 */
export async function createNote(initialData = {}) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase
    .from('notes')
    .insert({
      owner_id: user.id,
      title: initialData.title || '',
      content: initialData.content || '',
      subject: initialData.subject || '',
      is_pinned: false,
      is_shared: false,
      is_public: false,
    })
    .select()
    .single();

  if (error) {
    console.error('[createNote]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  revalidatePath('/notes');

  const { normaliseNote } = await import('@/lib/supabase/queries/notes');
  return { data: normaliseNote(data), error: null };
}

// ─── updateNote ──────────────────────────────────────────────────────────────
/**
 * Partial update of a note's content fields.  Only updates the fields provided
 * in `fields`.  Automatically sets updated_at = now().
 *
 * Accepted fields: title, content, subject
 */
export async function updateNote(noteId, fields = {}) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  // Whitelist only allowed fields
  const allowed = {};
  if (fields.title !== undefined) allowed.title = fields.title;
  if (fields.content !== undefined) allowed.content = fields.content;
  if (fields.subject !== undefined) allowed.subject = fields.subject;
  allowed.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from('notes')
    .update(allowed)
    .eq('id', noteId)
    .eq('owner_id', user.id)
    .select()
    .single();

  if (error) {
    console.error('[updateNote]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  // No revalidatePath here — the editor does optimistic updates + debounce
  const { normaliseNote } = await import('@/lib/supabase/queries/notes');
  return { data: normaliseNote(data), error: null };
}

// ─── deleteNote ──────────────────────────────────────────────────────────────
/**
 * Soft-delete a note by setting deleted_at = now().
 */
export async function deleteNote(noteId) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { error } = await supabase
    .from('notes')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', noteId)
    .eq('owner_id', user.id);

  if (error) {
    console.error('[deleteNote]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  revalidatePath('/notes');
  return { data: { success: true }, error: null };
}

// ─── togglePin ───────────────────────────────────────────────────────────────
/**
 * Toggle the is_pinned flag on a note.
 */
export async function togglePin(noteId) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  // Fetch current pin state
  const { data: current, error: fetchError } = await supabase
    .from('notes')
    .select('is_pinned')
    .eq('id', noteId)
    .eq('owner_id', user.id)
    .single();

  if (fetchError) {
    console.error('[togglePin] fetch', fetchError.message);
    return { data: null, error: { error: 'db_error', message: fetchError.message } };
  }

  const newPinned = !current.is_pinned;

  const { data, error } = await supabase
    .from('notes')
    .update({ is_pinned: newPinned, updated_at: new Date().toISOString() })
    .eq('id', noteId)
    .eq('owner_id', user.id)
    .select()
    .single();

  if (error) {
    console.error('[togglePin] update', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  revalidatePath('/notes');
  const { normaliseNote } = await import('@/lib/supabase/queries/notes');
  return { data: normaliseNote(data), error: null };
}

// ─── duplicateNote ───────────────────────────────────────────────────────────
/**
 * Duplicate an existing note. The new note belongs to the current user with
 * is_pinned = false, is_shared = false, is_public = false.
 */
export async function duplicateNote(noteId) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  // Fetch the source note
  const { data: source, error: fetchError } = await supabase
    .from('notes')
    .select('*')
    .eq('id', noteId)
    .single();

  if (fetchError || !source) {
    console.error('[duplicateNote] fetch', fetchError?.message);
    return { data: null, error: { error: 'db_error', message: fetchError?.message || 'Note not found' } };
  }

  const { data, error } = await supabase
    .from('notes')
    .insert({
      owner_id: user.id,
      title: `${source.title || 'Untitled'} (Copy)`,
      content: source.content,
      subject: source.subject,
      file_url: source.file_url,
      is_pinned: false,
      is_shared: false,
      is_public: false,
    })
    .select()
    .single();

  if (error) {
    console.error('[duplicateNote] insert', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  revalidatePath('/notes');
  const { normaliseNote } = await import('@/lib/supabase/queries/notes');
  return { data: normaliseNote(data), error: null };
}

// ─── shareNote ───────────────────────────────────────────────────────────────
/**
 * Share a note with another user by public username,
 * then inserts into note_shares.
 */
export async function shareNote(noteId, username, permission = 'viewer') {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }
  if (!await ownsNote(supabase, noteId, user.id)) return SHARE_DENIED;


  if (!['viewer', 'editor'].includes(permission) || typeof username !== 'string' || !username.trim() || username.length > 100) {
    return { data: null, error: { error: 'validation', message: 'Invalid username or sharing permission.' } };
  }

  const { data: targetProfile, error: profileError } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username.trim())
    .maybeSingle();

  if (profileError) {
    console.error('[shareNote] profile lookup', profileError.message);
    return { data: null, error: { error: 'db_error', message: profileError.message } };
  }

  if (!targetProfile) {
    return { data: null, error: { error: 'not_found', message: 'No user found with that username.' } };
  }

  if (targetProfile.id === user.id) {
    return { data: null, error: { error: 'validation', message: 'You cannot share a note with yourself.' } };
  }

  // Check if already shared
  const { data: existing } = await supabase
    .from('note_shares')
    .select('id')
    .eq('note_id', noteId)
    .eq('shared_with', targetProfile.id)
    .maybeSingle();

  if (existing) {
    return { data: null, error: { error: 'duplicate', message: 'Note is already shared with this user.' } };
  }

  const { data, error } = await supabase
    .from('note_shares')
    .insert({
      note_id: noteId,
      shared_by: user.id,
      shared_with: targetProfile.id,
      permission: permission,
    })
    .select()
    .single();

  if (error) {
    console.error('[shareNote] insert', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  await supabase.from('notes').update({ is_shared: true })
    .eq('id', noteId).eq('owner_id', user.id).is('room_id', null);

  // Fire notification to the recipient user
  try {
    const { createNotification } = await import('@/app/actions/notifications');
    // Retrieve sender full_name
    const { data: senderProf } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle();
    // Retrieve note title
    const { data: noteInfo } = await supabase
      .from('notes')
      .select('title')
      .eq('id', noteId)
      .maybeSingle();

    const senderName = senderProf?.full_name || 'A study partner';
    const noteTitle = noteInfo?.title || 'Untitled Note';

    await createNotification({
      recipientId: targetProfile.id,
      type: 'note_shared',
      title: `📝 Note shared: "${noteTitle}"`,
      body: `${senderName} shared the note "${noteTitle}" with you.`,
      entityType: 'note',
      entityId: noteId,
    });
  } catch (notifErr) {
    console.warn('[shareNote] Failed to send notification to recipient:', notifErr);
  }

  revalidatePath('/notes');
  return { data, error: null };
}

// ─── removeCollaborator ──────────────────────────────────────────────────────
/**
 * Remove a collaborator (note_shares row) by share ID.
 */
export async function removeCollaborator(shareId, noteId) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }
  if (!await ownsNote(supabase, noteId, user.id)) return SHARE_DENIED;


  const { error } = await supabase
    .from('note_shares')
    .delete()
    .eq('id', shareId)
    .eq('note_id', noteId)
    .eq('shared_by', user.id);

  if (error) {
    console.error('[removeCollaborator]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  const remaining = await supabase.from('note_shares').select('id').eq('note_id', noteId).limit(1);
  if (!remaining.error && remaining.data.length === 0) {
    await supabase.from('notes').update({ is_shared: false })
      .eq('id', noteId).eq('owner_id', user.id).is('room_id', null);
  }

  revalidatePath('/notes');
  return { data: { success: true }, error: null };
}

// ─── createPublicLink ────────────────────────────────────────────────────────
/**
 * Generate a secure public share token for a note.
 */
export async function createPublicLink(noteId) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }
  if (!await ownsNote(supabase, noteId, user.id)) return SHARE_DENIED;


  // Check if one already exists
  const { data: existing } = await supabase
    .from('note_public_links')
    .select('*')
    .eq('note_id', noteId)
    .eq('created_by', user.id)
    .maybeSingle();

  if (existing) {
    return { data: existing, error: null };
  }

  // Generate a secure random token
  const token = Array.from(crypto.getRandomValues(new Uint8Array(24)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  const { data, error } = await supabase
    .from('note_public_links')
    .insert({
      note_id: noteId,
      created_by: user.id,
      token: token,
    })
    .select()
    .single();

  if (error) {
    console.error('[createPublicLink]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  // Mark note as public
  await supabase
    .from('notes')
    .update({ is_public: true })
    .eq('id', noteId)
    .eq('owner_id', user.id);

  return { data, error: null };
}

// ─── removePublicLink ────────────────────────────────────────────────────────
export async function removePublicLink(noteId) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }
  if (!await ownsNote(supabase, noteId, user.id)) return SHARE_DENIED;


  const { error } = await supabase
    .from('note_public_links')
    .delete()
    .eq('note_id', noteId)
    .eq('created_by', user.id);

  if (error) {
    console.error('[removePublicLink]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  await supabase
    .from('notes')
    .update({ is_public: false })
    .eq('id', noteId)
    .eq('owner_id', user.id);

  return { data: { success: true }, error: null };
}

// ─── getSharedNotes ──────────────────────────────────────────────────────────
/**
 * Fetch notes shared WITH the authenticated user.
 */
export async function getSharedNotes() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { fetchSharedNotes: fetchShared } = await import('@/lib/supabase/queries/notes');
  return fetchShared(supabase, user.id);
}

// ─── getCollaborators ────────────────────────────────────────────────────────
/**
 * Fetch the collaborator list for a note.
 */
export async function getCollaborators(noteId) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase
    .from('note_shares')
    .select('id, shared_with, permission, created_at')
    .eq('note_id', noteId);

  if (error) {
    console.error('[getCollaborators]', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  return { data: data || [], error: null };
}
