/**
 * Notes — Supabase query helpers
 * ─────────────────────────────────────────────────────────
 * These are plain async functions (NOT Server Actions) that use the
 * authenticated Supabase client passed in from the caller.
 */

/**
 * Normalise a raw Supabase `notes` row into the shape the UI components expect.
 *
 * DB columns        → UI keys
 * ──────────────────────────────
 * id                → id
 * title             → title
 * content           → content
 * subject           → subject
 * is_pinned         → pinned
 * is_shared         → shared
 * is_public         → isPublic
 * updated_at        → updatedAt   (relative string)
 * created_at        → createdAt
 * owner_id          → ownerId
 * room_id           → roomId
 * file_url          → fileUrl
 * deleted_at        → deletedAt
 */
function formatRelativeTime(dateString) {
  if (!dateString) return 'Recently';
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHrs = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHrs / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHrs < 24) return `${diffHrs} hour${diffHrs === 1 ? '' : 's'} ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 14) return '1 week ago';
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function normaliseNote(row) {
  return {
    id: row.id,
    title: row.title ?? '',
    content: row.content ?? '',
    subject: row.subject ?? 'Physics',
    pinned: row.is_pinned ?? false,
    shared: row.is_shared ?? false,
    isPublic: row.is_public ?? false,
    updatedAt: formatRelativeTime(row.updated_at),
    updatedAtRaw: row.updated_at,
    createdAt: row.created_at,
    ownerId: row.owner_id,
    roomId: row.room_id,
    fileUrl: row.file_url,
    deletedAt: row.deleted_at,
    collaborators: row._collaborators ?? [],
  };
}

// ─── fetchMyNotes ────────────────────────────────────────────────────────────
/**
 * Fetch all non-deleted notes owned by the current user.
 * Ordered: pinned first, then by updated_at descending.
 */
export async function fetchMyNotes(supabase) {
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .is('deleted_at', null)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('[fetchMyNotes]', error.message);
    return { data: null, error };
  }

  return { data: (data || []).map(normaliseNote), error: null };
}

// ─── fetchNoteById ───────────────────────────────────────────────────────────
/**
 * Fetch a single note by ID (must be owned by or shared with the current user
 * via RLS).
 */
export async function fetchNoteById(supabase, noteId) {
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .eq('id', noteId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) {
    console.error('[fetchNoteById]', error.message);
    return { data: null, error };
  }

  return { data: data ? normaliseNote(data) : null, error: null };
}

// ─── fetchSharedNotes ────────────────────────────────────────────────────────
/**
 * Fetch notes that have been shared WITH the current user via note_shares.
 */
export async function fetchSharedNotes(supabase, userId) {
  // First get note_ids from note_shares where shared_with = userId
  const { data: shares, error: sharesError } = await supabase
    .from('note_shares')
    .select('note_id, permission')
    .eq('shared_with', userId);

  if (sharesError) {
    console.error('[fetchSharedNotes]', sharesError.message);
    return { data: null, error: sharesError };
  }

  if (!shares || shares.length === 0) {
    return { data: [], error: null };
  }

  const noteIds = shares.map((s) => s.note_id);

  const { data: notes, error: notesError } = await supabase
    .from('notes')
    .select('*')
    .in('id', noteIds)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });

  if (notesError) {
    console.error('[fetchSharedNotes] notes query', notesError.message);
    return { data: null, error: notesError };
  }

  return { data: (notes || []).map(normaliseNote), error: null };
}

// ─── searchNotes ─────────────────────────────────────────────────────────────
/**
 * Full-text search across title, content, and subject for the current user's
 * non-deleted notes.  Uses ilike for simplicity (Supabase RLS ensures only
 * the user's own notes are returned).
 */
export async function searchNotes(supabase, query) {
  const q = `%${query}%`;

  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .is('deleted_at', null)
    .or(`title.ilike.${q},content.ilike.${q},subject.ilike.${q}`)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('[searchNotes]', error.message);
    return { data: null, error };
  }

  return { data: (data || []).map(normaliseNote), error: null };
}

// ─── fetchCollaborators ──────────────────────────────────────────────────────
/**
 * Fetch the list of users a note has been shared with (for the share modal).
 */
export async function fetchCollaborators(supabase, noteId) {
  const { data, error } = await supabase
    .from('note_shares')
    .select('id, shared_with, permission, created_at')
    .eq('note_id', noteId);

  if (error) {
    console.error('[fetchCollaborators]', error.message);
    return { data: null, error };
  }

  return { data: data || [], error: null };
}
