'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createRoom } from '@/app/actions/rooms';
import { isUuid } from '@/lib/security/access';
import { revalidatePath } from 'next/cache';

// Helper to generate consistent avatar gradient based on string ID
function getAvatarGradient(id) {
  const gradients = [
    'from-[#B36357] to-[#D98B7D]',
    'from-[#6B7280] to-[#3F3F46]',
    'from-[#4C1D95] to-[#312E81]',
    'from-[#1F2937] to-[#374151]',
    'from-[#059669] to-[#047857]',
    'from-[#D97706] to-[#B45309]',
    'from-[#2563EB] to-[#1D4ED8]',
  ];
  if (!id) return gradients[0];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash << 5) - hash + id.charCodeAt(i);
    hash |= 0;
  }
  const idx = Math.abs(hash) % gradients.length;
  return gradients[idx];
}

async function getMatch(supabase, actor, id) {
  if (!isUuid(id) || id === actor) return null;
  const direct = await supabase.from('ai_matches').select('*').eq('id', id).maybeSingle();
  if (direct.error) throw new Error('Could not load the match.');
  if (direct.data) return direct.data;
  const pair = await supabase.from('ai_matches').select('*')
    .or(`and(user_a_id.eq.${actor},user_b_id.eq.${id}),and(user_a_id.eq.${id},user_b_id.eq.${actor})`)
    .order('created_at').order('id');
  if (pair.error) throw new Error('Could not load the match.');
  return pair.data.find((match) => match.status === 'accepted') || pair.data[0] || null;
}

function displayMatch(match, profile, actor, messages = []) {
  const incoming = messages.filter((message) => message.sender_id !== actor);
  const invite = messages.find((message) => message.type === 'invite');
  return {
    id: match.id,
    matchId: match.id,
    user_id: profile.id,
    name: profile.full_name || profile.username || 'Study partner',
    match: match.compatibility_score === null ? null : Math.round(Number(match.compatibility_score)),
    subjects: match.shared_subjects || [],
    reason: match.match_reason,
    strengths: match.shared_subjects || [],
    avatarColor: getAvatarGradient(profile.id),
    status: match.status,
    canRespond: match.status === 'pending' && match.user_b_id === actor && Boolean(invite),
    canInvite: match.status === 'pending' && match.user_a_id === actor && !invite,
    lastInteractionAt: Date.parse(messages[0]?.created_at || match.created_at),
    msgCount: incoming.filter((message) => !message.is_read).length,
  };
}

/**
 * 1. getMyMatchPreferences
 * Gets the current user's match preferences row from ai_match_preferences.
 */
export async function getMyMatchPreferences() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: null, error: { message: 'Not authenticated' } };
    }

    const { data, error } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.error('[getMyMatchPreferences] Error:', error.message);
      return { data: null, error: { message: error.message } };
    }

    return { data, error: null };
  } catch (err) {
    console.error('[getMyMatchPreferences] Exception:', err);
    return { data: null, error: { message: err.message || 'Failed to get preferences' } };
  }
}

/**
 * 2. updateMatchPreferences
 * Creates or updates current user's ai_match_preferences row.
 */
export async function updateMatchPreferences(updates) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: null, error: { message: 'Not authenticated' } };
    }

    const payload = {
      user_id: user.id,
      subjects: updates.subjects || [],
      exam: updates.exam || null,
      languages: updates.languages || [],
      availability: updates.availability || null,
      goals: updates.goals || null,
      preferred_group_size: updates.preferred_group_size || 2,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('ai_match_preferences')
      .upsert(payload, { onConflict: 'user_id' })
      .select()
      .single();

    if (error) {
      console.error('[updateMatchPreferences] Error:', error.message);
      return { data: null, error: { message: error.message } };
    }

    // Trigger match generation when preferences update
    const generation = await generateMatches();
    if (generation.error) return { data, error: generation.error };

    revalidatePath('/ai-matching');
    return { data, error: null };
  } catch (err) {
    console.error('[updateMatchPreferences] Exception:', err);
    return { data: null, error: { message: err.message || 'Failed to update preferences' } };
  }
}

export async function generateMatches() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: [], error: { message: 'Not authenticated' } };

  const { data: profiles, error } = await supabase.from('profiles').select('id')
    .neq('id', user.id).order('id').limit(100);
  if (error) return { data: [], error: { message: 'Could not load study partners.' } };
  const admin = createAdminClient();
  const matches = [];
  for (const profile of profiles) {
    const result = await admin.rpc('suggest_focusroom_match', { p_actor: user.id, p_partner: profile.id });
    if (result.error) return { data: matches, error: { message: 'Could not generate all matches.' } };
    if (result.data) matches.push({ id: result.data });
  }
  revalidatePath('/ai-matching');
  return { data: matches, error: null };
}

export async function getMyMatches() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: [], setupRequired: true, error: { message: 'Not authenticated' } };

  const [preferences, matches, messages] = await Promise.all([
    supabase.from('ai_match_preferences').select('subjects').eq('user_id', user.id).maybeSingle(),
    supabase.from('ai_matches').select('*').order('created_at').order('id'),
    supabase.from('match_messages').select('match_id, sender_id, type, is_read, created_at')
      .order('created_at', { ascending: false }),
  ]);
  if (preferences.error || matches.error || messages.error) {
    return { data: [], error: { message: 'Could not load matches.' } };
  }
  const partnerId = (match) => match.user_a_id === user.id ? match.user_b_id : match.user_a_id;
  if (!matches.data.length) return { data: [], setupRequired: !preferences.data?.subjects?.length, error: null };
  const profiles = await supabase.from('profiles').select('id, full_name, username')
    .in('id', [...new Set(matches.data.map(partnerId))]);
  if (profiles.error) return { data: [], error: { message: 'Could not load matched profiles.' } };
  const profilesById = new Map(profiles.data.map((profile) => [profile.id, profile]));
  const data = matches.data.flatMap((match) => {
    const profile = profilesById.get(partnerId(match));
    return profile ? [displayMatch(match, profile, user.id, messages.data.filter((row) => row.match_id === match.id))] : [];
  });
  data.sort((a, b) => b.lastInteractionAt - a.lastInteractionAt || (b.match ?? 0) - (a.match ?? 0));
  return { data, setupRequired: false, error: null };
}

export async function getMatchDetail(matchId) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const match = user && await getMatch(supabase, user.id, matchId);
    if (!match) throw new Error();
    const partner = match.user_a_id === user.id ? match.user_b_id : match.user_a_id;
    const { data: profile, error } = await supabase.from('profiles').select('id, full_name, username')
      .eq('id', partner).single();
    if (error) throw new Error();
    const { data: invitations, error: invitationError } = await supabase.from('match_messages')
      .select('type, sender_id, is_read, created_at').eq('match_id', match.id).eq('type', 'invite');
    if (invitationError) throw new Error();
    return { data: displayMatch(match, profile, user.id, invitations), error: null };
  } catch {
    return { data: null, error: { message: 'Match unavailable.' } };
  }
}

async function sendMatchEntry(matchId, content, invite) {
  if (!isUuid(matchId) || typeof content !== 'string' || !content.trim() || content.length > 2000) {
    return { success: false, error: 'Enter a message of 1 to 2,000 characters.' };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('send_focusroom_match_message', {
    p_match: matchId, p_content: content.trim(), p_invite: invite,
  });
  if (error || !data?.id) return { success: false, error: invite ? 'Invitation unavailable.' : 'An accepted match is required to chat.' };
  revalidatePath('/ai-matching');
  return { success: true, message: data };
}

export async function inviteToStudy(matchId, message) {
  return sendMatchEntry(matchId, message || 'Would you like to study together?', true);
}

export async function sendMatchMessage(matchId, content) {
  return sendMatchEntry(matchId, content, false);
}

export async function respondToStudyInvite(matchId, accept) {
  if (!isUuid(matchId) || typeof accept !== 'boolean') return { success: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc('respond_focusroom_match', { p_match: matchId, p_accept: accept });
  if (error) return { success: false };
  revalidatePath('/ai-matching');
  return { success: true };
}

export async function startChatWithMatch(matchId) {
  const { data: match } = await getMatchDetail(matchId);
  if (match?.status !== 'accepted') return { success: false, error: 'An accepted match is required.' };
  const { data, error } = await createRoom({
    name: `Study Session with ${match.name}`, max_members: 2, is_private: true, subject: match.subjects[0],
  });
  if (error) return { success: false, error: error.message };
  return { success: true, roomId: data.id };
}

export async function getMatchMessageHistory(matchId) {
  if (!isUuid(matchId)) return { success: false, messages: [] };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, messages: [] };
  const match = await supabase.from('ai_matches').select('id').eq('id', matchId).maybeSingle();
  if (match.error || !match.data) return { success: false, messages: [] };
  const { data, error } = await supabase.from('match_messages').select('id,sender_id,content,created_at')
    .eq('match_id', matchId).order('created_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false }).limit(100);
  if (error) return { success: false, messages: [] };
  return { success: true, messages: data.reverse().map((row) => ({
    id: row.id, senderId: row.sender_id, text: row.content, created_at: row.created_at,
    timestamp: row.created_at ? new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
    isOwn: row.sender_id === user.id,
    initials: row.sender_id === user.id ? 'YO' : 'PA',
  })) };
}

export async function toggleFollowUser(targetUserId) {
  if (!isUuid(targetUserId)) return { success: false };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || targetUserId === user.id) return { success: false };
  const existing = await supabase.from('user_followers').select('id')
    .eq('follower_id', user.id).eq('following_id', targetUserId).maybeSingle();
  if (existing.error) return { success: false };
  const result = existing.data
    ? await supabase.from('user_followers').delete().eq('id', existing.data.id)
    : await supabase.from('user_followers').insert({
      follower_id: user.id, following_id: targetUserId, status: 'pending',
    });
  if (result.error) return { success: false, error: 'Could not update the follow request.' };
  revalidatePath('/ai-matching');
  return { success: true, isFollowing: false, isPending: !existing.data };
}

export async function markMatchMessagesAsRead(matchId) {
  if (!isUuid(matchId)) return { success: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc('read_focusroom_match', { p_match: matchId });
  if (error) return { success: false };
  revalidatePath('/ai-matching');
  return { success: true };
}
