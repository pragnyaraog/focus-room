'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

// ─── getNotifications ─────────────────────────────────────────────────────────
export async function getNotifications(filter = 'all', limit = 50, offset = 0) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: [], error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id);

  if (filter === 'unread') {
    query = query.eq('is_read', false);
  } else if (filter === 'invites') {
    query = query.in('type', ['room_invite', 'study_partner_invite_accepted', 'study_invite']);
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('[getNotifications] error:', error.message);
    return { data: [], error: { error: 'db_error', message: error.message } };
  }

  return { data: data || [], error: null };
}

// ─── getUnreadCount ──────────────────────────────────────────────────────────
export async function getUnreadCount() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: 0, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('is_read', false);

  if (error) {
    console.error('[getUnreadCount] error:', error.message);
    return { data: 0, error: { error: 'db_error', message: error.message } };
  }

  return { data: count || 0, error: null };
}

// ─── markAsRead ───────────────────────────────────────────────────────────────
export async function markAsRead(notificationId) {
  if (!notificationId) {
    return { data: null, error: { error: 'invalid_argument', message: 'Notification ID is required.' } };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) {
    console.error('[markAsRead] error:', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  revalidatePath('/notifications');
  return { data, error: null };
}

// ─── markAllAsRead ───────────────────────────────────────────────────────────
export async function markAllAsRead() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', user.id)
    .eq('is_read', false)
    .select();

  if (error) {
    console.error('[markAllAsRead] error:', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  revalidatePath('/notifications');
  return { data, error: null };
}

// ─── getNotificationPreferences ──────────────────────────────────────────────
export async function getNotificationPreferences() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    console.error('[getNotificationPreferences] fetch error:', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  if (!data) {
    const { data: inserted, error: insertError } = await supabase
      .from('notification_preferences')
      .insert({
        user_id: user.id,
        session_reminders: true,
        study_partner_invites: true,
        ai_coach_suggestions: false,
        new_messages: true,
        room_invites: true,
        weekly_progress_summary: false,
        product_updates: false,
      })
      .select()
      .single();

    if (insertError) {
      console.error('[getNotificationPreferences] insert error:', insertError.message);
      return { data: null, error: { error: 'db_error', message: insertError.message } };
    }

    return { data: inserted, error: null };
  }

  return { data, error: null };
}

// ─── updateNotificationPreferences ───────────────────────────────────────────
export async function updateNotificationPreferences(updates) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { error: 'not_authenticated', message: 'You must be signed in.' } };
  }

  const payload = {
    ...updates,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('notification_preferences')
    .update(payload)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) {
    console.error('[updateNotificationPreferences] error:', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  return { data, error: null };
}

// ─── createNotification ─────────────────────────────────────────────────────
/**
 * Centralized notification creator — all features should call this
 * instead of inserting directly into the notifications table.
 * Uses the admin client to bypass RLS (recipients ≠ current user).
 */
export async function createNotification({
  recipientId,
  type,
  title,
  body = '',
  actorId = null,
  actionUrl = null,
  metadata = null,
}) {
  if (!recipientId || !type || !title) {
    return { data: null, error: { error: 'validation', message: 'recipientId, type, and title are required.' } };
  }

  const adminSupabase = createAdminClient();
  if (!adminSupabase) {
    // Fallback to authenticated server client
    const supabase = await createClient();
    const payload = {
      user_id: recipientId,
      type,
      title,
      message: body,
      is_read: false,
      created_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from('notifications')
      .insert(payload)
      .select()
      .single();

    if (error) {
      console.error('[createNotification] fallback error:', error.message);
      return { data: null, error: { error: 'db_error', message: error.message } };
    }
    return { data, error: null };
  }

  const payload = {
    user_id: recipientId,
    type,
    title,
    message: body,
    is_read: false,
    created_at: new Date().toISOString(),
  };

  const { data, error } = await adminSupabase
    .from('notifications')
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error('[createNotification] error:', error.message);
    return { data: null, error: { error: 'db_error', message: error.message } };
  }

  return { data, error: null };
}
