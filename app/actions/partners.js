'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

// ── helpers ──────────────────────────────────────────────────────────────────

async function getAuthUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { user: null, error: 'not_authenticated' };
  return { user, error: null };
}

// ── updatePresence ─────────────────────────────────────────────────────────
/**
 * Upserts the current user's online presence row.
 * Call on page load / heartbeat.
 * @param {'online'|'offline'} status
 */
export async function updatePresence(status = 'online') {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { error: authErr };

    const { error } = await supabase
      .from('user_presence')
      .upsert(
        { user_id: user.id, status, last_seen: new Date().toISOString() },
        { onConflict: 'user_id' }
      );

    if (error) {
      console.error('[updatePresence]', error.message);
      return { error: error.message };
    }
    return { error: null };
  } catch (err) {
    console.error('[updatePresence] exception:', err);
    return { error: err.message };
  }
}

// ── getStudyPartners ──────────────────────────────────────────────────────────
/**
 * Returns confirmed study partners with their online status.
 */
export async function getStudyPartners() {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { data: [], error: authErr };

    // Get partner rows where I am either user_id_1 or user_id_2
    const { data: rows, error } = await supabase
      .from('study_partners')
      .select('*')
      .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`);

    if (error) {
      console.error('[getStudyPartners]', error.message);
      return { data: [], error: error.message };
    }

    if (!rows || rows.length === 0) return { data: [], error: null };

    // Resolve partner IDs
    const partnerIds = rows.map(r => r.user_id_1 === user.id ? r.user_id_2 : r.user_id_1);

    // Fetch profiles
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, timezone')
      .in('id', partnerIds);

    // Fetch presence
    const { data: presenceRows } = await supabase
      .from('user_presence')
      .select('user_id, status, last_seen')
      .in('user_id', partnerIds);

    const presenceMap = new Map((presenceRows || []).map(p => [p.user_id, p]));
    const profileMap = new Map((profiles || []).map(p => [p.id, p]));

    const partners = rows.map(row => {
      const partnerId = row.user_id_1 === user.id ? row.user_id_2 : row.user_id_1;
      const prof = profileMap.get(partnerId) || {};
      const presence = presenceMap.get(partnerId);
      const online = presence?.status === 'online';
      // Consider offline if last_seen > 5 minutes ago
      const lastSeen = presence?.last_seen ? new Date(presence.last_seen) : null;
      const isRecentlyActive = lastSeen && (Date.now() - lastSeen.getTime()) < 5 * 60 * 1000;

      return {
        partnershipId: row.id,
        id: partnerId,
        name: prof.full_name || prof.username || 'Study Partner',
        avatar_url: prof.avatar_url || null,
        timezone: prof.timezone || 'GMT+5:30',
        online: online && isRecentlyActive,
        last_seen: presence?.last_seen || null,
        since: row.created_at,
      };
    });

    return { data: partners, error: null };
  } catch (err) {
    console.error('[getStudyPartners] exception:', err);
    return { data: [], error: err.message };
  }
}

// ── getPartnerRequests ────────────────────────────────────────────────────────
/**
 * Returns incoming pending requests and outgoing requests.
 */
export async function getPartnerRequests() {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { incoming: [], outgoing: [], error: authErr };

    const { data: rows, error } = await supabase
      .from('study_partner_requests')
      .select('*')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[getPartnerRequests]', error.message);
      return { incoming: [], outgoing: [], error: error.message };
    }

    const incoming = (rows || []).filter(r => r.receiver_id === user.id && r.status === 'pending');
    const outgoing = (rows || []).filter(r => r.sender_id === user.id);

    // Enrich with profiles
    const allUserIds = [
      ...new Set([
        ...incoming.map(r => r.sender_id),
        ...outgoing.map(r => r.receiver_id),
      ]),
    ];

    let profileMap = new Map();
    if (allUserIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, username, avatar_url')
        .in('id', allUserIds);
      profileMap = new Map((profiles || []).map(p => [p.id, p]));
    }

    const enrich = (req, otherId) => {
      const prof = profileMap.get(otherId) || {};
      return {
        ...req,
        other_user_id: otherId,
        other_name: prof.full_name || prof.username || 'Student',
        other_avatar: prof.avatar_url || null,
      };
    };

    return {
      incoming: incoming.map(r => enrich(r, r.sender_id)),
      outgoing: outgoing.map(r => enrich(r, r.receiver_id)),
      error: null,
    };
  } catch (err) {
    console.error('[getPartnerRequests] exception:', err);
    return { incoming: [], outgoing: [], error: err.message };
  }
}

// ── getPartnerRequestStatus ───────────────────────────────────────────────────
/**
 * Returns the relationship status between current user and targetUserId.
 * Possible values: 'none' | 'request_sent' | 'request_received' | 'partners'
 */
export async function getPartnerRequestStatus(targetUserId) {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { status: 'none', requestId: null };

    // Check if partners
    const { data: partnerRow } = await supabase
      .from('study_partners')
      .select('id')
      .or(`and(user_id_1.eq.${user.id},user_id_2.eq.${targetUserId}),and(user_id_1.eq.${targetUserId},user_id_2.eq.${user.id})`)
      .maybeSingle();

    if (partnerRow) return { status: 'partners', partnershipId: partnerRow.id, requestId: null };

    // Check pending request
    const { data: req } = await supabase
      .from('study_partner_requests')
      .select('id, sender_id, receiver_id, status')
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${targetUserId}),and(sender_id.eq.${targetUserId},receiver_id.eq.${user.id})`)
      .eq('status', 'pending')
      .maybeSingle();

    if (req) {
      if (req.sender_id === user.id) return { status: 'request_sent', requestId: req.id };
      return { status: 'request_received', requestId: req.id };
    }

    return { status: 'none', requestId: null };
  } catch (err) {
    console.error('[getPartnerRequestStatus] exception:', err);
    return { status: 'none', requestId: null };
  }
}

// ── sendPartnerRequest ────────────────────────────────────────────────────────
/**
 * Send a study partner request to targetUserId.
 */
export async function sendPartnerRequest(targetUserId, message = '') {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { success: false, error: 'Not authenticated.' };

    if (!targetUserId || targetUserId === user.id) {
      return { success: false, error: 'Invalid target user.' };
    }

    // Check if request already exists
    const { data: existing } = await supabase
      .from('study_partner_requests')
      .select('id, status')
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${targetUserId}),and(sender_id.eq.${targetUserId},receiver_id.eq.${user.id})`)
      .maybeSingle();

    if (existing) {
      if (existing.status === 'pending') return { success: false, error: 'Request already pending.' };
    }

    // Check if already partners
    const { data: partnerRow } = await supabase
      .from('study_partners')
      .select('id')
      .or(`and(user_id_1.eq.${user.id},user_id_2.eq.${targetUserId}),and(user_id_1.eq.${targetUserId},user_id_2.eq.${user.id})`)
      .maybeSingle();

    if (partnerRow) return { success: false, error: 'Already study partners.' };

    // Insert the request
    const { data, error } = await supabase
      .from('study_partner_requests')
      .insert({
        sender_id: user.id,
        receiver_id: targetUserId,
        status: 'pending',
        message: message.trim() || null,
      })
      .select()
      .single();

    if (error) {
      console.error('[sendPartnerRequest]', error.message);
      return { success: false, error: error.message };
    }

    // Send notification
    try {
      const { createNotification } = await import('@/app/actions/notifications');
      const { data: senderProf } = await supabase
        .from('profiles')
        .select('full_name, username')
        .eq('id', user.id)
        .maybeSingle();
      const senderName = senderProf?.full_name || senderProf?.username || 'A student';
      await createNotification({
        recipientId: targetUserId,
        type: 'study_invite',
        title: `🤝 Study partner request from ${senderName}`,
        body: message.trim() || `${senderName} wants to be your study partner!`,
        entityType: 'partner_request',
        entityId: data.id,
      });
    } catch (notifErr) {
      console.warn('[sendPartnerRequest] notification error:', notifErr);
    }

    revalidatePath('/ai-matching');
    return { success: true, data };
  } catch (err) {
    console.error('[sendPartnerRequest] exception:', err);
    return { success: false, error: err.message };
  }
}

// ── acceptPartnerRequest ──────────────────────────────────────────────────────
/**
 * Accept an incoming partner request.
 */
export async function acceptPartnerRequest(requestId) {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { success: false, error: 'Not authenticated.' };

    // Fetch the request to confirm receiver
    const { data: req, error: reqErr } = await supabase
      .from('study_partner_requests')
      .select('*')
      .eq('id', requestId)
      .eq('receiver_id', user.id)
      .eq('status', 'pending')
      .maybeSingle();

    if (reqErr || !req) {
      return { success: false, error: 'Request not found or already processed.' };
    }

    // Update request status to accepted
    await supabase
      .from('study_partner_requests')
      .update({ status: 'accepted' })
      .eq('id', requestId);

    // Insert into study_partners (use admin to bypass RLS for mutual insert)
    const admin = createAdminClient();
    const { error: insertErr } = await admin
      .from('study_partners')
      .insert({ user_id_1: req.sender_id, user_id_2: user.id });

    if (insertErr && !insertErr.message?.includes('duplicate')) {
      console.error('[acceptPartnerRequest] insert error:', insertErr.message);
      return { success: false, error: insertErr.message };
    }

    // Send notification to original sender
    try {
      const { createNotification } = await import('@/app/actions/notifications');
      const { data: acceptorProf } = await supabase
        .from('profiles')
        .select('full_name, username')
        .eq('id', user.id)
        .maybeSingle();
      const acceptorName = acceptorProf?.full_name || acceptorProf?.username || 'Your study partner';
      await createNotification({
        recipientId: req.sender_id,
        type: 'study_partner_invite_accepted',
        title: `🎉 ${acceptorName} accepted your partner request!`,
        body: `You and ${acceptorName} are now study partners. Start chatting!`,
        entityType: 'partner',
        entityId: req.sender_id,
      });
    } catch (notifErr) {
      console.warn('[acceptPartnerRequest] notification error:', notifErr);
    }

    revalidatePath('/ai-matching');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err) {
    console.error('[acceptPartnerRequest] exception:', err);
    return { success: false, error: err.message };
  }
}

// ── declinePartnerRequest ─────────────────────────────────────────────────────
/**
 * Decline an incoming partner request.
 */
export async function declinePartnerRequest(requestId) {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { success: false, error: 'Not authenticated.' };

    const { error } = await supabase
      .from('study_partner_requests')
      .update({ status: 'declined' })
      .eq('id', requestId)
      .eq('receiver_id', user.id);

    if (error) {
      console.error('[declinePartnerRequest]', error.message);
      return { success: false, error: error.message };
    }

    revalidatePath('/ai-matching');
    return { success: true };
  } catch (err) {
    console.error('[declinePartnerRequest] exception:', err);
    return { success: false, error: err.message };
  }
}

// ── cancelPartnerRequest ──────────────────────────────────────────────────────
/**
 * Cancel a pending outgoing request.
 */
export async function cancelPartnerRequest(requestId) {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { success: false, error: 'Not authenticated.' };

    const { error } = await supabase
      .from('study_partner_requests')
      .delete()
      .eq('id', requestId)
      .eq('sender_id', user.id);

    if (error) {
      console.error('[cancelPartnerRequest]', error.message);
      return { success: false, error: error.message };
    }

    revalidatePath('/ai-matching');
    return { success: true };
  } catch (err) {
    console.error('[cancelPartnerRequest] exception:', err);
    return { success: false, error: err.message };
  }
}

// ── removeStudyPartner ────────────────────────────────────────────────────────
/**
 * Remove an existing study partner relationship.
 */
export async function removeStudyPartner(partnerUserId) {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { success: false, error: 'Not authenticated.' };

    const { error } = await supabase
      .from('study_partners')
      .delete()
      .or(`and(user_id_1.eq.${user.id},user_id_2.eq.${partnerUserId}),and(user_id_1.eq.${partnerUserId},user_id_2.eq.${user.id})`);

    if (error) {
      console.error('[removeStudyPartner]', error.message);
      return { success: false, error: error.message };
    }

    revalidatePath('/ai-matching');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err) {
    console.error('[removeStudyPartner] exception:', err);
    return { success: false, error: err.message };
  }
}

// ── invitePartnerToRoom ───────────────────────────────────────────────────────
/**
 * Send a room invite notification to a study partner.
 */
export async function invitePartnerToRoom(partnerUserId, roomId, roomName = '') {
  try {
    const supabase = await createClient();
    const { user, error: authErr } = await getAuthUser(supabase);
    if (authErr) return { success: false, error: 'Not authenticated.' };

    const { data: senderProf } = await supabase
      .from('profiles')
      .select('full_name, username')
      .eq('id', user.id)
      .maybeSingle();
    const senderName = senderProf?.full_name || senderProf?.username || 'Your study partner';

    const { createNotification } = await import('@/app/actions/notifications');
    await createNotification({
      recipientId: partnerUserId,
      type: 'room_invite',
      title: `📚 ${senderName} invited you to a study room`,
      body: roomName ? `Join "${roomName}" for a study session!` : 'Join the study room!',
      entityType: 'room',
      entityId: roomId,
      actionUrl: `/study-rooms/${roomId}`,
    });

    return { success: true };
  } catch (err) {
    console.error('[invitePartnerToRoom] exception:', err);
    return { success: false, error: err.message };
  }
}
