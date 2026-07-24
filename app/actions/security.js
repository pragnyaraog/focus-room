'use server';

import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';

/**
 * User-Agent parser helper
 */
function parseUserAgent(ua) {
  if (!ua) return 'Browser Session';

  let browser = 'Browser';
  if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/')) browser = 'Chrome';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

  let os = 'Unknown OS';
  if (ua.includes('Mac OS X') || ua.includes('Macintosh')) os = 'macOS';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} on ${os}`;
}

// ─── changePassword ───────────────────────────────────────────────────────────
/**
 * Verifies current password first via sign-in check, then updates password to newPassword.
 */
export async function changePassword(currentPassword, newPassword) {
  if (!currentPassword || !newPassword) {
    return { data: null, error: { message: 'Current and new password are required.' } };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    return { data: null, error: { message: 'You must be signed in.' } };
  }

  // 1. Verify current password
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });

  if (signInError) {
    return { data: null, error: { message: signInError.message || 'Current password is incorrect.' } };
  }

  // 2. Update password
  const { data, error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateError) {
    console.error('[changePassword] error:', updateError.message);
    return { data: null, error: { message: updateError.message } };
  }

  return { data: { success: true }, error: null };
}

// ─── MFA Actions ─────────────────────────────────────────────────────────────

/**
 * Gets MFA factors list for current user
 */
export async function getMFAStatus() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: { enabled: false, factors: [] }, error: null };
  }

  const { data, error } = await supabase.auth.mfa.listFactors();

  if (error) {
    console.error('[getMFAStatus] error:', error.message);
    return { data: { enabled: false, factors: [] }, error: null };
  }

  const verifiedTotp = (data?.totp || []).filter(f => f.status === 'verified');
  return {
    data: {
      enabled: verifiedTotp.length > 0,
      factors: data?.totp || [],
      verifiedFactorId: verifiedTotp[0]?.id || null,
    },
    error: null,
  };
}

/**
 * Enrolls a TOTP factor for 2FA
 */
export async function enrollMFA() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
  });

  if (error) {
    console.error('[enrollMFA] error:', error.message);
    return { data: null, error: { message: error.message } };
  }

  return {
    data: {
      factorId: data.id,
      qrCode: data.totp?.qr_code,
      secret: data.totp?.secret,
      uri: data.totp?.uri,
    },
    error: null,
  };
}

/**
 * Verifies a TOTP factor using a challenge + 6-digit code
 */
export async function verifyMFA({ factorId, code }) {
  if (!factorId || !code) {
    return { data: null, error: { message: 'Factor ID and verification code are required.' } };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { message: 'You must be signed in.' } };
  }

  // 1. Create challenge
  const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
    factorId,
  });

  if (challengeError) {
    console.error('[verifyMFA] challenge error:', challengeError.message);
    return { data: null, error: { message: challengeError.message } };
  }

  // 2. Verify code
  const { data: verifyData, error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challengeData.id,
    code,
  });

  if (verifyError) {
    console.error('[verifyMFA] verify error:', verifyError.message);
    return { data: null, error: { message: verifyError.message } };
  }

  revalidatePath('/settings');
  return { data: { success: true }, error: null };
}

/**
 * Unenrolls a TOTP factor
 */
export async function unenrollMFA(factorId) {
  if (!factorId) {
    return { data: null, error: { message: 'Factor ID is required.' } };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { message: 'You must be signed in.' } };
  }

  const { data, error } = await supabase.auth.mfa.unenroll({
    factorId,
  });

  if (error) {
    console.error('[unenrollMFA] error:', error.message);
    return { data: null, error: { message: error.message } };
  }

  revalidatePath('/settings');
  return { data: { success: true }, error: null };
}

// ─── User Sessions Actions ───────────────────────────────────────────────────

/**
 * Logs the current device session into `user_sessions`.
 * Sets `is_current = true` for this device, and `is_current = false` for other sessions of this user.
 */
export async function logCurrentSession(userAgent) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { message: 'You must be signed in.' } };
  }

  const deviceLabel = parseUserAgent(userAgent);

  // Set all existing sessions for this user to is_current = false
  await supabase
    .from('user_sessions')
    .update({ is_current: false })
    .eq('user_id', user.id);

  // Check if session row with same device_label exists
  const { data: existing } = await supabase
    .from('user_sessions')
    .select('id')
    .eq('user_id', user.id)
    .eq('device_label', deviceLabel)
    .maybeSingle();

  if (existing) {
    const { data: updated, error: updateErr } = await supabase
      .from('user_sessions')
      .update({
        is_current: true,
        last_active_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single();

    if (updateErr) {
      console.error('[logCurrentSession] update error:', updateErr.message);
      return { data: null, error: { message: updateErr.message } };
    }

    return { data: updated, error: null };
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from('user_sessions')
      .insert({
        user_id: user.id,
        device_label: deviceLabel,
        is_current: true,
        last_active_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertErr) {
      console.error('[logCurrentSession] insert error:', insertErr.message);
      return { data: null, error: { message: insertErr.message } };
    }

    return { data: inserted, error: null };
  }
}

/**
 * Fetches user_sessions ordered by last_active_at desc.
 */
export async function getUserSessions() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('user_sessions')
    .select('*')
    .eq('user_id', user.id)
    .order('last_active_at', { ascending: false });

  if (error) {
    console.error('[getUserSessions] error:', error.message);
    return { data: [], error: null };
  }

  return { data: data || [], error: null };
}

/**
 * Revokes a user_session row by deleting it from `user_sessions`.
 *
 * NOTE: Fully invalidating the actual Supabase auth session server-side
 * requires the Admin API (supabase.auth.admin.signOut(sessionId)) or revoking refresh tokens.
 * Deleting the row from user_sessions removes it from the displayed active sessions list.
 */
export async function revokeSession(sessionId) {
  if (!sessionId) {
    return { data: null, error: { message: 'Session ID is required.' } };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { message: 'You must be signed in.' } };
  }

  const { error } = await supabase
    .from('user_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', user.id);

  if (error) {
    console.error('[revokeSession] error:', error.message);
    return { data: null, error: { message: error.message } };
  }

  revalidatePath('/settings');
  return { data: { success: true }, error: null };
}

// ─── deleteAccount ────────────────(Secure Server-Only Route)─────────────────

/**
 * Uses the Service Role Key server-side to delete the currently authenticated user
 * via Supabase Admin API (`supabase.auth.admin.deleteUser`).
 * Verifies requesting user ID server-side before executing delete.
 */
export async function deleteAccount() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, error: { message: 'You must be signed in to delete your account.' } };
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!serviceRoleKey || !supabaseUrl) {
    console.error('[deleteAccount] Service role key or Supabase URL missing.');
    return { data: null, error: { message: 'Server configuration error.' } };
  }

  // Create admin client with service role key
  const adminSupabase = createAdminClient(supabaseUrl, serviceRoleKey);

  // Delete user from auth.users (cascades to public tables)
  const { error: deleteError } = await adminSupabase.auth.admin.deleteUser(user.id);

  if (deleteError) {
    console.error('[deleteAccount] admin delete error:', deleteError.message);
    return { data: null, error: { message: deleteError.message } };
  }

  // Sign out user session
  await supabase.auth.signOut();

  return { data: { success: true }, error: null };
}
