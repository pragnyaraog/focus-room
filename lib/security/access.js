import 'server-only';

export class AccessError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function isUuid(value) {
  return typeof value === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}

export async function requireUser(supabase) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) throw new AccessError(401, 'Sign in to continue.');
  return data.user;
}

export async function requireActiveRoom(supabase, userId, roomId) {
  if (!isUuid(roomId)) throw new AccessError(400, 'Invalid room ID.');

  const { data: membership, error: membershipError } = await supabase
    .from('room_members').select('room_id').eq('room_id', roomId).eq('user_id', userId).maybeSingle();
  if (membershipError) throw new AccessError(503, 'Room access could not be checked.');
  if (!membership) throw new AccessError(403, 'Active room membership is required.');

  const { data: room, error } = await supabase
    .from('study_rooms').select('id, status, created_by, is_private, name, subject, description')
    .eq('id', roomId).eq('status', 'active').maybeSingle();
  if (error) throw new AccessError(503, 'Room access could not be checked.');
  if (!room) throw new AccessError(403, 'Active room membership is required.');
  return room;
}

export function safeError(error, fallback) {
  return error instanceof AccessError ? error.message : fallback;
}
