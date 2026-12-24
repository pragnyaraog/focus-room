'use server';

import { createClient } from '@/lib/supabase/server';
import { AccessError, isUuid, requireActiveRoom, requireUser, safeError } from '@/lib/security/access';

const MESSAGE_COLUMNS = 'id, sender_id, content, type, file_url, created_at, profiles(full_name, avatar_url)';

export async function sendMessage(roomId, content, ...extraArguments) {
  try {
    const supabase = await createClient();
    const user = await requireUser(supabase);
    if (extraArguments.length || typeof content !== 'string' || content.length > 2000 || !content.trim()) {
      throw new AccessError(400, 'Enter a text message of 1 to 2,000 characters.');
    }
    await requireActiveRoom(supabase, user.id, roomId);
    const { data, error } = await supabase.from('room_messages')
      .insert({ room_id: roomId, sender_id: user.id, content: content.trim(), type: 'text' })
      .select(MESSAGE_COLUMNS).single();
    if (error || !data) throw new Error();
    return { success: true, message: data };
  } catch (error) {
    return { success: false, error: safeError(error, 'Could not send the message.') };
  }
}

export async function getMessageHistory(roomId, limit = 50, before = null, beforeId = null) {
  try {
    const supabase = await createClient();
    const user = await requireUser(supabase);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 ||
      (before !== null && (typeof before !== 'string' || before.length > 32 || !Number.isFinite(Date.parse(before))))) {
      throw new AccessError(400, 'Invalid history parameters.');
    }
    if (beforeId !== null && (!before || !isUuid(beforeId))) throw new AccessError(400, 'Invalid history cursor.');
    await requireActiveRoom(supabase, user.id, roomId);
    let query = supabase.from('room_messages').select(MESSAGE_COLUMNS)
      .eq('room_id', roomId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit);
    if (before) {
      const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(before)
        ? before : new Date(before).toISOString();
      query = beforeId
        ? query.or(`created_at.lt.${timestamp},and(created_at.eq.${timestamp},id.lt.${beforeId})`)
        : query.lt('created_at', timestamp);
    }
    const { data, error } = await query;
    if (error) throw new Error();
    return { success: true, messages: (data || []).reverse() };
  } catch (error) {
    return { success: false, error: safeError(error, 'Could not load room chat.') };
  }
}
