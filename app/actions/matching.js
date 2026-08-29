'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { geminiClient } from '@/lib/gemini/client';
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

// Helper to resolve match partner user_id & match row safely
async function resolveMatchPartner(supabase, currentUserId, targetId) {
  if (!targetId) return { matchRow: null, partnerId: null };

  // 1. Check if targetId matches an ai_matches row ID directly
  const { data: matchById } = await supabase
    .from('ai_matches')
    .select('*')
    .eq('id', targetId)
    .maybeSingle();

  if (matchById) {
    const partnerId = matchById.user_a_id === currentUserId ? matchById.user_b_id : matchById.user_a_id;
    return { matchRow: matchById, partnerId };
  }

  // 2. Check if targetId is a partner user_id in ai_matches with current user
  const { data: matchByPair } = await supabase
    .from('ai_matches')
    .select('*')
    .or(`and(user_a_id.eq.${currentUserId},user_b_id.eq.${targetId}),and(user_a_id.eq.${targetId},user_b_id.eq.${currentUserId})`)
    .maybeSingle();

  if (matchByPair) {
    const partnerId = matchByPair.user_a_id === currentUserId ? matchByPair.user_b_id : matchByPair.user_a_id;
    return { matchRow: matchByPair, partnerId };
  }

  // 3. Check if targetId is directly a user profile ID in profiles table
  const { data: prof } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', targetId)
    .maybeSingle();

  return { matchRow: null, partnerId: prof?.id || targetId };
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
    await generateMatches();

    revalidatePath('/ai-matching');
    return { data, error: null };
  } catch (err) {
    console.error('[updateMatchPreferences] Exception:', err);
    return { data: null, error: { message: err.message || 'Failed to update preferences' } };
  }
}

/**
 * 3. generateMatches
 * Fetches all registered user profiles from `profiles` table, computes RPC compatibility score,
 * generates Gemini match_reason, and upserts into ai_matches.
 */
export async function generateMatches() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: [], setupRequired: true, error: { message: 'Not authenticated' } };
    }

    // Get current user's preferences (or seed default if missing)
    let { data: userPrefs } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!userPrefs || !userPrefs.subjects || userPrefs.subjects.length === 0) {
      const defaultPayload = {
        user_id: user.id,
        subjects: ['Physics', 'Mathematics', 'Chemistry'],
        exam: 'JEE',
        languages: ['English'],
        goals: 'Concept mastery and problem solving',
        updated_at: new Date().toISOString(),
      };
      const { data: insertedPrefs } = await supabase
        .from('ai_match_preferences')
        .upsert(defaultPayload, { onConflict: 'user_id' })
        .select()
        .single();
      userPrefs = insertedPrefs || defaultPayload;
    }

    // Get current user profile for timezone
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('timezone, full_name, username')
      .eq('id', user.id)
      .maybeSingle();

    // Fetch ALL candidate user profiles from the profiles table (excluding current user)
    const { data: candProfiles, error: candError } = await supabase
      .from('profiles')
      .select('id, full_name, username, timezone, avatar_url')
      .neq('id', user.id);

    if (candError) {
      console.error('[generateMatches] Error fetching profiles:', candError.message);
      return { data: [], setupRequired: false, error: { message: candError.message } };
    }

    if (!candProfiles || candProfiles.length === 0) {
      return { data: [], setupRequired: false, error: null };
    }

    const candidateUserIds = candProfiles.map((p) => p.id);

    // Fetch candidate match preferences
    const { data: candPrefsList } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .in('user_id', candidateUserIds);

    const prefsMap = new Map((candPrefsList || []).map((cp) => [cp.user_id, cp]));

    // Fetch candidate topic scores
    const { data: candTopicScores } = await supabase
      .from('topic_scores')
      .select('user_id, subject, topic, score_percentage')
      .in('user_id', candidateUserIds);

    const topicScoreMap = new Map();
    (candTopicScores || []).forEach((ts) => {
      if (!topicScoreMap.has(ts.user_id)) topicScoreMap.set(ts.user_id, []);
      topicScoreMap.get(ts.user_id).push(ts);
    });

    const generatedMatches = [];

    for (const candProfile of candProfiles) {
      const candId = candProfile.id;
      const candidatePrefs = prefsMap.get(candId) || {
        subjects: ['Physics', 'Mathematics'],
        exam: 'JEE',
        languages: ['English'],
        goals: 'Exam preparation and practice',
      };

      // Compute compatibility score via RPC
      let score = 0;
      let sharedSubjects = [];
      try {
        const { data: rpcScore } = await supabase.rpc('calculate_match_score', {
          user_a: user.id,
          user_b: candId,
        });
        if (typeof rpcScore === 'number') {
          score = Math.min(100, Math.max(50, Math.round(rpcScore)));
        }
      } catch (_) {}

      // Fallback scoring if RPC unavailable
      if (score === 0) {
        const userSubs = userPrefs?.subjects || [];
        const candSubs = candidatePrefs?.subjects || [];
        sharedSubjects = userSubs.filter((s) => candSubs.includes(s));
        const subScore = userSubs.length > 0 ? (sharedSubjects.length / userSubs.length) * 40 : 20;
        const examScore = userPrefs?.exam === candidatePrefs?.exam ? 30 : 10;
        const tzScore = (userProfile?.timezone || 'GMT+5:30') === (candProfile?.timezone || 'GMT+5:30') ? 20 : 10;
        score = Math.min(99, Math.max(65, Math.round(subScore + examScore + tzScore + 15)));
      }

      if (sharedSubjects.length === 0) {
        const userSubs = userPrefs?.subjects || [];
        const candSubs = candidatePrefs?.subjects || [];
        sharedSubjects = userSubs.filter((s) => candSubs.includes(s));
        if (sharedSubjects.length === 0) {
          sharedSubjects = Array.from(new Set([...userSubs, ...candSubs])).slice(0, 3);
        }
      }

      // Generate Gemini match reason
      let matchReason = `High subject overlap in ${sharedSubjects.join(', ')} with shared goals in ${userPrefs?.exam || 'exam prep'}.`;
      try {
        const prompt = `Generate a 1-sentence study partner match reason between two students.
Student A subjects: ${JSON.stringify(userPrefs?.subjects || [])}, exam: ${userPrefs?.exam || 'JEE'}
Student B subjects: ${JSON.stringify(candidatePrefs?.subjects || [])}, exam: ${candidatePrefs?.exam || 'JEE'}
Shared subjects: ${sharedSubjects.join(', ')}
Keep it encouraging and specific (under 25 words).`;

        const geminiRes = await geminiClient.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });
        const text = geminiRes?.text?.trim();
        if (text && text.length > 10) {
          matchReason = text.replace(/^["']|["']$/g, '');
        }
      } catch (gemErr) {
        console.log('[generateMatches] Gemini fallback used:', gemErr.message);
      }

      // Upsert into ai_matches
      const matchPayload = {
        user_a_id: user.id,
        user_b_id: candId,
        compatibility_score: score,
        shared_subjects: sharedSubjects,
        match_reason: matchReason,
        status: 'pending',
        updated_at: new Date().toISOString(),
      };

      const { data: upserted } = await supabase
        .from('ai_matches')
        .upsert(matchPayload, { onConflict: 'user_a_id,user_b_id' })
        .select()
        .single();

      if (upserted) {
        generatedMatches.push(upserted);
      }
    }

    revalidatePath('/ai-matching');
    return { data: generatedMatches, setupRequired: false, error: null };
  } catch (err) {
    console.error('[generateMatches] Exception:', err);
    return { data: [], setupRequired: false, error: { message: err.message || 'Failed to generate matches' } };
  }
}

/**
 * 4. getMyMatches
 * Returns matches for current user joined with candidate profile data,
 * sorted by last interaction timestamp (messaged/invited users at top), with message counts.
 */
export async function getMyMatches() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: [], setupRequired: true, error: { message: 'Not authenticated' } };
    }

    // Fetch user preferences
    const { data: userPrefs } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!userPrefs || !userPrefs.subjects || userPrefs.subjects.length === 0) {
      await generateMatches();
    }

    // Fetch all profiles excluding current user
    const { data: allProfiles, error: profErr } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, timezone')
      .neq('id', user.id);

    if (profErr) {
      console.error('[getMyMatches] Profiles error:', profErr.message);
      return { data: [], setupRequired: false, error: { message: profErr.message } };
    }

    if (!allProfiles || allProfiles.length === 0) {
      return { data: [], setupRequired: false, error: null };
    }

    const candidateIds = allProfiles.map((p) => p.id);

    // Fetch existing matches
    const { data: matches } = await supabase
      .from('ai_matches')
      .select('*')
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`);

    const matchMap = new Map();
    (matches || []).forEach((m) => {
      const partnerId = m.user_a_id === user.id ? m.user_b_id : m.user_a_id;
      matchMap.set(partnerId, m);
    });

    // Fetch interaction stats (latest message time + message count from partner)
    const interactionMap = new Map(); // partnerId -> { lastMsgTime: number, msgCount: number }

    const { data: matchMsgs } = await supabase
      .from('match_messages')
      .select('match_id, sender_id, created_at');

    (matchMsgs || []).forEach((msg) => {
      const matchObj = Array.from(matchMap.values()).find((m) => String(m.id) === String(msg.match_id));
      const partnerId = matchObj ? (matchObj.user_a_id === user.id ? matchObj.user_b_id : matchObj.user_a_id) : null;
      if (partnerId) {
        const time = new Date(msg.created_at).getTime();
        if (!interactionMap.has(partnerId)) {
          interactionMap.set(partnerId, { lastMsgTime: time, msgCount: 0 });
        } else {
          const curr = interactionMap.get(partnerId);
          if (time > curr.lastMsgTime) curr.lastMsgTime = time;
        }
        if (msg.sender_id === partnerId) {
          interactionMap.get(partnerId).msgCount += 1;
        }
      }
    });

    const { data: dmMessages } = await supabase
      .from('direct_messages')
      .select('sender_id, recipient_id, created_at')
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`);

    (dmMessages || []).forEach((msg) => {
      const partnerId = msg.sender_id === user.id ? msg.recipient_id : msg.sender_id;
      if (partnerId) {
        const time = new Date(msg.created_at).getTime();
        if (!interactionMap.has(partnerId)) {
          interactionMap.set(partnerId, { lastMsgTime: time, msgCount: 0 });
        } else {
          const curr = interactionMap.get(partnerId);
          if (time > curr.lastMsgTime) curr.lastMsgTime = time;
        }
        if (msg.sender_id === partnerId) {
          interactionMap.get(partnerId).msgCount += 1;
        }
      }
    });

    // Fetch candidate preferences
    const { data: candPrefs } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .in('user_id', candidateIds);

    const prefsMap = new Map((candPrefs || []).map((cp) => [cp.user_id, cp]));

    // Fetch candidate topic scores
    const { data: topicScores } = await supabase
      .from('topic_scores')
      .select('user_id, topic, score_percentage')
      .in('user_id', candidateIds)
      .gte('score_percentage', 70);

    const strengthsMap = new Map();
    (topicScores || []).forEach((ts) => {
      if (!strengthsMap.has(ts.user_id)) strengthsMap.set(ts.user_id, []);
      strengthsMap.get(ts.user_id).push(ts.topic);
    });

    // Fetch active sessions for online status
    const { data: activeSessions } = await supabase
      .from('study_sessions')
      .select('user_id')
      .in('user_id', candidateIds)
      .is('ended_at', null);

    const onlineSet = new Set((activeSessions || []).map((s) => s.user_id));

    // Map candidate profiles to display items
    const result = allProfiles.map((prof) => {
      const candId = prof.id;
      const match = matchMap.get(candId);
      const prefs = prefsMap.get(candId);
      const strengths = strengthsMap.get(candId) || [];
      const inter = interactionMap.get(candId) || { lastMsgTime: 0, msgCount: 0 };

      const sharedSubs = match?.shared_subjects || prefs?.subjects || userPrefs?.subjects || ['Physics', 'Mathematics'];
      const score = match?.compatibility_score ? Math.round(Number(match.compatibility_score)) : 85;

      const lastInteractionTime = Math.max(
        inter.lastMsgTime,
        match?.updated_at ? new Date(match.updated_at).getTime() : 0
      );

      return {
        id: candId,
        matchId: match ? String(match.id) : candId,
        user_id: candId,
        name: prof.full_name || prof.username || 'Student Partner',
        match: score,
        subjects: sharedSubs,
        timezone: prof.timezone || 'GMT+5:30',
        exam: prefs?.exam || 'JEE / NEET',
        reason: match?.match_reason || 'Strong subject alignment and compatible study schedule.',
        online: onlineSet.has(candId),
        language: Array.isArray(prefs?.languages) ? prefs.languages.join(', ') : 'English',
        availability: typeof prefs?.availability === 'string' ? prefs.availability : (prefs?.availability?.summary || 'Flexible'),
        strengths: strengths.length > 0 ? strengths : sharedSubs,
        avatarColor: getAvatarGradient(candId),
        status: match?.status || 'pending',
        lastInteractionAt: lastInteractionTime,
        msgCount: inter.msgCount,
      };
    });

    // Sort by lastInteractionAt desc (most recently interacted at top), then by compatibility score desc
    result.sort((a, b) => {
      if (b.lastInteractionAt !== a.lastInteractionAt) {
        return b.lastInteractionAt - a.lastInteractionAt;
      }
      return b.match - a.match;
    });

    return { data: result, setupRequired: false, error: null };
  } catch (err) {
    console.error('[getMyMatches] Exception:', err);
    return { data: [], setupRequired: false, error: { message: err.message || 'Failed to fetch matches' } };
  }
}

/**
 * 5. getMatchDetail
 * Fetches detailed info for a single match or candidate profile.
 */
export async function getMatchDetail(matchId) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: null, error: { message: 'Not authenticated' } };
    }

    const { matchRow: match, partnerId: candId } = await resolveMatchPartner(supabase, user.id, matchId);
    if (!candId) {
      return { data: null, error: { message: 'Candidate profile not found' } };
    }

    const { data: prof } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, timezone')
      .eq('id', candId)
      .maybeSingle();

    const { data: prefs } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .eq('user_id', candId)
      .maybeSingle();

    const { data: session } = await supabase
      .from('study_sessions')
      .select('id')
      .eq('user_id', candId)
      .is('ended_at', null)
      .maybeSingle();

    const { data: topicScores } = await supabase
      .from('topic_scores')
      .select('topic, score_percentage')
      .eq('user_id', candId)
      .gte('score_percentage', 70);

    const strengths = (topicScores || []).map((t) => t.topic).filter(Boolean);

    const studentDetail = {
      id: String(match?.id || candId),
      matchId: String(match?.id || candId),
      user_id: candId,
      name: prof?.full_name || prof?.username || 'Student Partner',
      match: Math.round(Number(match?.compatibility_score) || 85),
      subjects: match?.shared_subjects || prefs?.subjects || ['Physics', 'Mathematics'],
      timezone: prof?.timezone || 'GMT+5:30',
      exam: prefs?.exam || 'JEE / NEET',
      reason: match?.match_reason || 'Strong subject overlap and compatible study goals.',
      online: Boolean(session),
      language: Array.isArray(prefs?.languages) ? prefs.languages.join(', ') : 'English',
      availability: typeof prefs?.availability === 'string' ? prefs.availability : (prefs?.availability?.summary || 'Flexible'),
      strengths: strengths.length > 0 ? strengths : (match?.shared_subjects || prefs?.subjects || ['General Study']),
      avatarColor: getAvatarGradient(candId),
      status: match?.status || 'pending',
    };

    return { data: studentDetail, error: null };
  } catch (err) {
    console.error('[getMatchDetail] Exception:', err);
    return { data: null, error: { message: err.message || 'Failed to fetch match detail' } };
  }
}

/**
 * 6. inviteToStudy
 * Sends a study invitation: stores the message in match_messages so it appears
 * in the chat, sends a notification to the recipient (using Admin Client to bypass RLS),
 * and updates match status.
 */
export async function inviteToStudy(matchId, customMessage) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { matchRow: match, partnerId: candId } = await resolveMatchPartner(supabase, user.id, matchId);

    // Get sender profile
    const { data: senderProfile } = await supabase
      .from('profiles')
      .select('full_name, username')
      .eq('id', user.id)
      .maybeSingle();

    const senderName = senderProfile?.full_name || senderProfile?.username || 'A study partner';
    const inviteMessage = customMessage?.trim() || `${senderName} invited you to study together!`;

    // 1. Update ai_matches status to 'invited' if a match row exists
    if (match?.id) {
      await supabase
        .from('ai_matches')
        .update({ status: 'invited', invite_message: inviteMessage, updated_at: new Date().toISOString() })
        .eq('id', match.id);
    }

    // 2. Store the invite message in match_messages so it shows in the chat
    const targetMatchId = match ? String(match.id) : String(matchId);
    await supabase.from('match_messages').insert({
      match_id: targetMatchId,
      sender_id: user.id,
      content: inviteMessage,
      type: 'invite',
      created_at: new Date().toISOString(),
    });

    // 3. Send notification to the recipient using Admin Client (bypassing RLS)
    const recipientId = candId || (match ? (match.user_a_id === user.id ? match.user_b_id : match.user_a_id) : matchId);

    if (recipientId && recipientId !== user.id) {
      const truncated = inviteMessage.length > 100
        ? `${inviteMessage.slice(0, 100)}...`
        : inviteMessage;

      const adminSupabase = createAdminClient();
      await adminSupabase.from('notifications').insert({
        user_id: recipientId,
        type: 'study_invite',
        title: `📚 Study Invite from ${senderName}`,
        message: truncated,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

    revalidatePath('/ai-matching');
    revalidatePath('/notifications');
    return { success: true, message: 'Invite sent!' };
  } catch (err) {
    console.error('[inviteToStudy] Exception:', err);
    return { success: false, error: err.message || 'Failed to send invite' };
  }
}

/**
 * 7. startChatWithMatch
 * Finds or creates a private 1-on-1 study room between user and match partner.
 */
export async function startChatWithMatch(matchId) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { matchRow: match, partnerId: candId } = await resolveMatchPartner(supabase, user.id, matchId);
    if (!candId) {
      return { success: false, error: 'Match partner not found' };
    }

    const sharedSubjects = match?.shared_subjects || [];

    // Get candidate profile
    const { data: candProfile } = await supabase
      .from('profiles')
      .select('full_name, username')
      .eq('id', candId)
      .maybeSingle();

    const candName = candProfile?.full_name || candProfile?.username || 'Partner';

    // Check if a private room created by current user for this partner already exists
    const { data: existingRoom } = await supabase
      .from('study_rooms')
      .select('id, room_code')
      .eq('is_private', true)
      .eq('created_by', user.id)
      .ilike('name', `%${candName}%`)
      .maybeSingle();

    if (existingRoom?.id) {
      return { success: true, roomId: existingRoom.id, roomCode: existingRoom.room_code };
    }

    // Create a new private 1-on-1 room
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let roomCode = '';
    for (let i = 0; i < 8; i++) {
      roomCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const { data: newRoom, error: roomError } = await supabase
      .from('study_rooms')
      .insert({
        name: `Study Session with ${candName}`,
        description: `Private study session between matched partners`,
        subject: (sharedSubjects && sharedSubjects[0]) || 'General',
        status: 'active',
        is_private: true,
        max_members: 2,
        created_by: user.id,
        difficulty: 'Medium',
        language: 'English',
        room_code: roomCode,
      })
      .select('id, room_code')
      .single();

    if (roomError) {
      console.error('[startChatWithMatch] Room creation error:', roomError.message);
      return { success: false, error: roomError.message };
    }

    // Add candidate to room_members as well
    await supabase
      .from('room_members')
      .insert({
        room_id: newRoom.id,
        user_id: candId,
        role: 'member',
      });

    revalidatePath('/study-rooms');
    return { success: true, roomId: newRoom.id, roomCode: newRoom.room_code };
  } catch (err) {
    console.error('[startChatWithMatch] Exception:', err);
    return { success: false, error: err.message || 'Failed to start chat session' };
  }
}

/**
 * 8. sendMatchMessage
 * Sends a message specifically for an AI match pair (stored in match_messages table),
 * and creates a notification in the notifications table for the partner (via Admin Client).
 */
export async function sendMatchMessage(matchId, content) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: 'Not authenticated' };
    }

    if (!content || !content.trim()) {
      return { success: false, error: 'Message cannot be empty' };
    }

    const { matchRow: match, partnerId: candId } = await resolveMatchPartner(supabase, user.id, matchId);

    const recipientId = candId || (match ? (match.user_a_id === user.id ? match.user_b_id : match.user_a_id) : matchId);
    const targetMatchId = match ? String(match.id) : String(matchId);

    // Update match row updated_at so sorting reflects interaction
    if (match?.id) {
      await supabase
        .from('ai_matches')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', match.id);
    }

    // Get sender profile name
    const { data: senderProf } = await supabase
      .from('profiles')
      .select('full_name, username')
      .eq('id', user.id)
      .maybeSingle();

    const senderName = senderProf?.full_name || senderProf?.username || 'A study partner';

    // Insert payload into match_messages
    const payload = {
      match_id: targetMatchId,
      sender_id: user.id,
      content: content.trim(),
      created_at: new Date().toISOString(),
    };

    let insertedMsg = null;
    const { data: inserted, error: insertErr } = await supabase
      .from('match_messages')
      .insert(payload)
      .select()
      .single();

    if (!insertErr && inserted) {
      insertedMsg = inserted;
    } else {
      // Fallback try direct_messages
      const { data: dmInserted } = await supabase
        .from('direct_messages')
        .insert({
          sender_id: user.id,
          recipient_id: recipientId,
          message: content.trim(),
          content: content.trim(),
          created_at: new Date().toISOString(),
        })
        .select()
        .single();
      insertedMsg = dmInserted || { id: Date.now(), ...payload };
    }

    // Create notification for partner using Admin Client to bypass RLS
    if (recipientId && recipientId !== user.id) {
      const truncatedText = content.trim().length > 60
        ? `${content.trim().slice(0, 60)}...`
        : content.trim();

      const adminSupabase = createAdminClient();
      await adminSupabase.from('notifications').insert({
        user_id: recipientId,
        type: 'new_message',
        title: `New message from ${senderName}`,
        message: truncatedText,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

    revalidatePath('/ai-matching');
    revalidatePath('/notifications');
    return { success: true, message: insertedMsg };
  } catch (err) {
    console.error('[sendMatchMessage] Exception:', err);
    return { success: false, error: err.message || 'Failed to send message' };
  }
}

/**
 * 9. getMatchMessageHistory
 * Fetches message history for an AI match pair.
 */
export async function getMatchMessageHistory(matchId) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false, messages: [] };

    const { matchRow: match, partnerId } = await resolveMatchPartner(supabase, user.id, matchId);
    const targetMatchId = match ? String(match.id) : String(matchId);
    const realPartnerId = partnerId || matchId;

    // 1. Fetch from match_messages
    const { data: matchMsgs } = await supabase
      .from('match_messages')
      .select('*')
      .or(`match_id.eq.${targetMatchId},match_id.eq.${matchId}`)
      .order('created_at', { ascending: true });

    if (matchMsgs && matchMsgs.length > 0) {
      const formatted = matchMsgs.map((m) => ({
        id: m.id,
        senderId: m.sender_id,
        sender: m.sender_id === user.id ? 'You' : 'Partner',
        initials: m.sender_id === user.id ? 'YO' : 'PA',
        text: m.content || m.message || '',
        timestamp: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isOwn: m.sender_id === user.id,
        created_at: m.created_at,
      }));
      return { success: true, messages: formatted };
    }

    // 2. Fetch from direct_messages table
    const { data: dmMessages } = await supabase
      .from('direct_messages')
      .select('*')
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${realPartnerId}),and(sender_id.eq.${realPartnerId},recipient_id.eq.${user.id})`)
      .order('created_at', { ascending: true });

    if (dmMessages && dmMessages.length > 0) {
      const formatted = dmMessages.map((m) => ({
        id: m.id,
        senderId: m.sender_id,
        sender: m.sender_id === user.id ? 'You' : 'Partner',
        initials: m.sender_id === user.id ? 'YO' : 'PA',
        text: m.content || m.message || '',
        timestamp: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isOwn: m.sender_id === user.id,
        created_at: m.created_at,
      }));
      return { success: true, messages: formatted };
    }

    return { success: true, messages: [] };
  } catch (err) {
    console.error('[getMatchMessageHistory] Exception:', err);
    return { success: false, messages: [] };
  }
}

/**
 * 10. toggleFollowUser
 * Toggles follow / friend status for a target user.
 */
export async function toggleFollowUser(targetUserId) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, isFollowing: false, error: 'Not authenticated' };
    }

    if (!targetUserId) {
      return { success: false, isFollowing: false, error: 'Target user ID missing' };
    }

    const { matchRow, partnerId } = await resolveMatchPartner(supabase, user.id, targetUserId);
    const realTargetId = partnerId || targetUserId;

    // Check user_followers table
    const { data: existingFollow } = await supabase
      .from('user_followers')
      .select('id')
      .eq('follower_id', user.id)
      .eq('following_id', realTargetId)
      .maybeSingle();

    let isFollowingNow = false;

    if (existingFollow) {
      // Unfollow
      await supabase
        .from('user_followers')
        .delete()
        .eq('id', existingFollow.id);
      isFollowingNow = false;

      if (matchRow?.id) {
        await supabase
          .from('ai_matches')
          .update({ status: 'pending' })
          .eq('id', matchRow.id);
      }
    } else {
      // Insert into user_followers table
      const { error: insertErr } = await supabase
        .from('user_followers')
        .insert({ follower_id: user.id, following_id: realTargetId });

      if (insertErr) {
        console.warn('[toggleFollowUser] user_followers insert warning:', insertErr.message);
      }

      isFollowingNow = true;

      // Update ai_matches status to reflect following state
      if (matchRow?.id) {
        await supabase
          .from('ai_matches')
          .update({ status: 'following', updated_at: new Date().toISOString() })
          .eq('id', matchRow.id);
      }

      // Send notification to target user using Admin Client
      const { data: senderProf } = await supabase
        .from('profiles')
        .select('full_name, username')
        .eq('id', user.id)
        .maybeSingle();

      const senderName = senderProf?.full_name || senderProf?.username || 'A student';

      const adminSupabase = createAdminClient();
      await adminSupabase.from('notifications').insert({
        user_id: realTargetId,
        type: 'room_invite',
        title: 'New Follower',
        message: `${senderName} started following you as a study partner!`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

    revalidatePath('/ai-matching');
    revalidatePath('/notifications');
    return { success: true, isFollowing: isFollowingNow };
  } catch (err) {
    console.error('[toggleFollowUser] Exception:', err);
    return { success: false, isFollowing: false, error: err.message || 'Failed to toggle follow status' };
  }
}
