'use server';

import { createClient } from '@/lib/supabase/server';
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

      // 1. Compute compatibility score via RPC
      let score = 0;
      let sharedSubjects = [];

      const { data: rpcRes, error: rpcError } = await supabase
        .rpc('compute_compatibility_score', { user_a: user.id, user_b: candId });

      if (!rpcError && rpcRes) {
        const row = Array.isArray(rpcRes) ? rpcRes[0] : rpcRes;
        if (row) {
          score = Math.round(Number(row.score) || 0);
          sharedSubjects = Array.isArray(row.shared_subjects) ? row.shared_subjects : [];
        }
      }

      // Fallback score calculation if RPC is 0 or sharedSubjects empty
      if (sharedSubjects.length === 0) {
        const mySubjectsSet = new Set(userPrefs.subjects || ['Physics', 'Mathematics']);
        const candSubs = candidatePrefs.subjects && candidatePrefs.subjects.length > 0 ? candidatePrefs.subjects : ['Physics', 'Mathematics'];
        sharedSubjects = candSubs.filter((s) => mySubjectsSet.has(s));
        if (sharedSubjects.length === 0) sharedSubjects = [candSubs[0] || 'Physics'];
        const maxLen = Math.max((userPrefs.subjects || []).length, candSubs.length) || 1;
        const overlapRatio = sharedSubjects.length / maxLen;
        const tzMatch = (userProfile?.timezone && candProfile?.timezone && userProfile.timezone === candProfile.timezone) ? 1.0 : 0.3;
        score = Math.max(72, Math.round((overlapRatio * 70) + (tzMatch * 30)));
      }

      // 2. Check if ai_matches entry already exists for (user_a, user_b)
      const { data: existingMatch } = await supabase
        .from('ai_matches')
        .select('*')
        .eq('user_a_id', user.id)
        .eq('user_b_id', candId)
        .maybeSingle();

      let reasonText = existingMatch?.match_reason || null;

      if (!reasonText) {
        try {
          const prompt = `You are an AI study matching assistant for a student platform.
Explain in ONE concise sentence why User A and User B were matched as study partners.

User A:
- Exam: ${userPrefs.exam || 'General'}
- Subjects: ${(userPrefs.subjects || []).join(', ')}
- Timezone: ${userProfile?.timezone || 'GMT+5:30'}
- Goals: ${userPrefs.goals || 'General focus'}

User B (${candProfile.full_name || candProfile.username || 'Partner'}):
- Exam: ${candidatePrefs.exam || 'General'}
- Subjects: ${(candidatePrefs.subjects || sharedSubjects).join(', ')}
- Timezone: ${candProfile.timezone || 'GMT+5:30'}
- Goals: ${candidatePrefs.goals || 'General focus'}

Shared Subjects: ${sharedSubjects.join(', ')}
Calculated Compatibility Score: ${score}%

Instructions:
Return ONLY ONE concise sentence (max 25 words) explaining why they matched, matching this tone: "Both studying Thermodynamics and Rotational Dynamics at advanced levels. Overlapping peak focus window is 9:00 AM - 11:00 AM."`;

          const aiResult = await geminiClient.generate({ contents: prompt });
          if (aiResult.success && aiResult.text) {
            reasonText = aiResult.text.trim().replace(/^["']|["']$/g, '');
          }
        } catch (err) {
          console.warn('[generateMatches] Gemini reasoning fallback:', err.message);
        }

        if (!reasonText) {
          reasonText = `Both studying ${sharedSubjects.slice(0, 2).join(' and ') || 'similar topics'} for ${candidatePrefs.exam || 'upcoming exams'} with compatible study goals.`;
        }
      }

      const matchPayload = {
        user_a_id: user.id,
        user_b_id: candId,
        compatibility_score: score,
        shared_subjects: sharedSubjects,
        match_reason: reasonText,
        status: existingMatch?.status || 'pending',
        created_at: existingMatch?.created_at || new Date().toISOString(),
      };

      let upsertedRow = null;
      if (existingMatch?.id) {
        const { data: updated } = await supabase
          .from('ai_matches')
          .update(matchPayload)
          .eq('id', existingMatch.id)
          .select()
          .single();
        upsertedRow = updated;
      } else {
        const { data: inserted } = await supabase
          .from('ai_matches')
          .insert(matchPayload)
          .select()
          .single();
        upsertedRow = inserted;
      }

      if (upsertedRow) {
        generatedMatches.push(upsertedRow);
      }
    }

    return { data: generatedMatches, setupRequired: false, error: null };
  } catch (err) {
    console.error('[generateMatches] Exception:', err);
    return { data: [], setupRequired: false, error: { message: err.message || 'Failed to generate matches' } };
  }
}

/**
 * 4. getMyMatches
 * Loads ALL profiles from the profiles table, merges with any existing ai_matches
 * data for the current user. Returns every profile so client-side filters work on
 * the full set.
 */
export async function getMyMatches() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: [], setupRequired: false, error: { message: 'Not authenticated' } };
    }

    // 1. Fetch ALL profiles except current user (source of truth)
    const { data: allProfiles, error: profileError } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, timezone')
      .neq('id', user.id);

    if (profileError) {
      console.error('[getMyMatches] profiles error:', profileError.message);
      return { data: [], setupRequired: false, error: { message: profileError.message } };
    }

    if (!allProfiles || allProfiles.length === 0) {
      return { data: [], setupRequired: false, error: null };
    }

    const allIds = allProfiles.map((p) => p.id);

    // 2. Fetch existing ai_matches for current user (may not exist for all profiles yet)
    const { data: existingMatches } = await supabase
      .from('ai_matches')
      .select('*')
      .eq('user_a_id', user.id);

    const matchMap = new Map((existingMatches || []).map((m) => [m.user_b_id, m]));

    // 3. Fetch all preferences for these users
    const { data: allPrefs } = await supabase
      .from('ai_match_preferences')
      .select('user_id, subjects, exam, languages, availability, goals')
      .in('user_id', allIds);

    const prefsMap = new Map((allPrefs || []).map((p) => [p.user_id, p]));

    // 4. Online status via active study_sessions
    const { data: activeSessions } = await supabase
      .from('study_sessions')
      .select('user_id')
      .in('user_id', allIds)
      .is('ended_at', null);

    const onlineUserSet = new Set((activeSessions || []).map((s) => s.user_id));

    // 5. Topic scores for Strengths
    const { data: topicScores } = await supabase
      .from('topic_scores')
      .select('user_id, subject, topic, score_percentage')
      .in('user_id', allIds);

    const strengthsMap = new Map();
    (topicScores || []).forEach((ts) => {
      if (ts.score_percentage >= 70) {
        if (!strengthsMap.has(ts.user_id)) strengthsMap.set(ts.user_id, []);
        strengthsMap.get(ts.user_id).push(ts.topic || ts.subject);
      }
    });

    // 6. Follow status
    const { data: followRows } = await supabase
      .from('user_followers')
      .select('following_id')
      .eq('follower_id', user.id);

    const followingSet = new Set((followRows || []).map((f) => f.following_id));

    // 7. Build student list from ALL profiles, merging match data where available
    const students = allProfiles.map((prof) => {
      const candId = prof.id;
      const match = matchMap.get(candId) || null;
      const prefs = prefsMap.get(candId) || {};
      const topicStrengths = strengthsMap.get(candId) || [];

      const name = prof.full_name || prof.username || 'Student Partner';

      // Subjects: prefer shared_subjects from match, then candidate prefs, then default
      // Use only real subjects — no fallback defaults, so subject filter is accurate
      const subjects = (match?.shared_subjects && match.shared_subjects.length > 0)
        ? match.shared_subjects
        : (prefs.subjects && prefs.subjects.length > 0 ? prefs.subjects : []);

      const languagesList = Array.isArray(prefs.languages) && prefs.languages.length > 0
        ? prefs.languages.join(', ')
        : 'English';

      let availText = 'Flexible availability';
      if (typeof prefs.availability === 'string' && prefs.availability) {
        availText = prefs.availability;
      } else if (prefs.availability && typeof prefs.availability === 'object') {
        availText = prefs.availability.summary || prefs.availability.text || 'Flexible availability';
      }

      const strengths = topicStrengths.length > 0
        ? topicStrengths
        : (subjects.length > 0 ? subjects : ['General Study']);
      const isFollowing = followingSet.has(candId) || match?.status === 'following';

      // Compatibility score: use match row if present, else 0 (will generate on demand)
      const score = match ? Math.round(Number(match.compatibility_score) || 0) : 0;
      const subjectLabel = subjects.length > 0 ? subjects.slice(0, 2).join(' and ') : 'various subjects';
      const reason = match?.match_reason
        || `Studying ${subjectLabel} with aligned exam goals.`;

      return {
        id: match ? String(match.id) : `profile-${candId}`,
        matchId: match ? String(match.id) : null,
        user_id: candId,
        name,
        match: score,
        subjects,
        timezone: prof.timezone || 'GMT+5:30',
        exam: prefs.exam || 'JEE / NEET',
        reason,
        online: onlineUserSet.has(candId),
        language: languagesList,
        availability: availText,
        strengths,
        avatarColor: getAvatarGradient(candId),
        status: match?.status || 'new',
        isFollowing,
        inviteMessage: match?.invite_message || null,
      };
    });

    // Sort: matched (have ai_match row) and higher score first, then unmatched alphabetically
    students.sort((a, b) => {
      if (b.match !== a.match) return b.match - a.match;
      return a.name.localeCompare(b.name);
    });

    return { data: students, setupRequired: false, error: null };
  } catch (err) {
    console.error('[getMyMatches] Exception:', err);
    return { data: [], setupRequired: false, error: { message: err.message || 'Failed to fetch matches' } };
  }
}


/**
 * 5. getMatchDetail
 * Gets full match detail for right side panel.
 */
export async function getMatchDetail(matchId) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { data: null, error: { message: 'Not authenticated' } };

    // Fetch match row
    const { data: match, error } = await supabase
      .from('ai_matches')
      .select('*')
      .or(`id.eq.${matchId},user_b_id.eq.${matchId}`)
      .eq('user_a_id', user.id)
      .maybeSingle();

    if (error || !match) {
      return { data: null, error: { message: error?.message || 'Match not found' } };
    }

    const candId = match.user_b_id;

    // Profile
    const { data: prof } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, timezone')
      .eq('id', candId)
      .maybeSingle();

    // Prefs
    const { data: prefs } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .eq('user_id', candId)
      .maybeSingle();

    // Online status
    const { data: session } = await supabase
      .from('study_sessions')
      .select('id')
      .eq('user_id', candId)
      .is('ended_at', null)
      .maybeSingle();

    // Topic scores
    const { data: topicScores } = await supabase
      .from('topic_scores')
      .select('topic, score_percentage')
      .eq('user_id', candId)
      .gte('score_percentage', 70);

    const strengths = (topicScores || []).map((t) => t.topic).filter(Boolean);

    const studentDetail = {
      id: String(match.id),
      matchId: String(match.id),
      user_id: candId,
      name: prof?.full_name || prof?.username || 'Student Partner',
      match: Math.round(Number(match.compatibility_score) || 0),
      subjects: match.shared_subjects || prefs?.subjects || [],
      timezone: prof?.timezone || 'GMT+5:30',
      exam: prefs?.exam || 'JEE / NEET',
      reason: match.match_reason || 'Strong subject overlap and compatible study goals.',
      online: Boolean(session),
      language: Array.isArray(prefs?.languages) ? prefs.languages.join(', ') : 'English',
      availability: typeof prefs?.availability === 'string' ? prefs.availability : (prefs?.availability?.summary || 'Flexible'),
      strengths: strengths.length > 0 ? strengths : (match.shared_subjects || prefs?.subjects || ['General Study']),
      avatarColor: getAvatarGradient(candId),
      status: match.status || 'pending',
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
 * in the chat, sends a notification to the recipient, and updates match status.
 */
export async function inviteToStudy(matchId, customMessage) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: 'Not authenticated' };
    }

    // Fetch match row to get candidate user_id
    const { data: match } = await supabase
      .from('ai_matches')
      .select('*')
      .or(`id.eq.${matchId},user_b_id.eq.${matchId}`)
      .eq('user_a_id', user.id)
      .maybeSingle();

    // Resolve candidate id — try match row first, then as a direct profile id
    let candId = match?.user_b_id || null;
    if (!candId) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', matchId)
        .maybeSingle();
      candId = prof?.id || matchId;
    }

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
        .update({ status: 'invited', invite_message: inviteMessage })
        .eq('id', match.id);
    }

    // 2. Store the invite message in match_messages so it shows in the chat
    const targetMatchId = match ? String(match.id) : null;
    if (targetMatchId) {
      await supabase.from('match_messages').insert({
        match_id: targetMatchId,
        sender_id: user.id,
        content: inviteMessage,
        type: 'invite',
        created_at: new Date().toISOString(),
      });
    }

    // 3. Send notification to the recipient
    if (candId && candId !== user.id) {
      const truncated = inviteMessage.length > 100
        ? `${inviteMessage.slice(0, 100)}...`
        : inviteMessage;

      await supabase.from('notifications').insert({
        user_id: candId,
        type: 'study_invite',
        title: `📚 Study Invite from ${senderName}`,
        message: truncated,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

    revalidatePath('/ai-matching');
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

    // Find match row by match id or candidate user_b_id
    const { data: match } = await supabase
      .from('ai_matches')
      .select('*')
      .or(`id.eq.${matchId},user_b_id.eq.${matchId}`)
      .eq('user_a_id', user.id)
      .maybeSingle();

    let candId = null;
    let sharedSubjects = [];
    if (match) {
      candId = match.user_b_id;
      sharedSubjects = match.shared_subjects || [];
    } else {
      // Check if matchId is a valid user ID directly in profiles
      const { data: candUser } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', matchId)
        .maybeSingle();
      if (candUser) {
        candId = candUser.id;
      }
    }

    if (!candId) {
      return { success: false, error: 'Match record not found' };
    }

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
 * and creates a notification in the notifications table for the partner.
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

    // Lookup match row to find candidate user_b_id
    const { data: match } = await supabase
      .from('ai_matches')
      .select('*')
      .or(`id.eq.${matchId},user_b_id.eq.${matchId}`)
      .eq('user_a_id', user.id)
      .maybeSingle();

    const recipientId = match ? match.user_b_id : matchId;
    const targetMatchId = match ? String(match.id) : String(matchId);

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

    // Create notification for partner
    if (recipientId && recipientId !== user.id) {
      const truncatedText = content.trim().length > 60
        ? `${content.trim().slice(0, 60)}...`
        : content.trim();

      await supabase.from('notifications').insert({
        user_id: recipientId,
        type: 'new_message',
        title: `New message from ${senderName}`,
        message: truncatedText,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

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

    // Find match row ID if candidate ID passed
    const { data: match } = await supabase
      .from('ai_matches')
      .select('id, user_b_id')
      .or(`id.eq.${matchId},user_b_id.eq.${matchId}`)
      .eq('user_a_id', user.id)
      .maybeSingle();

    const targetMatchId = match ? String(match.id) : String(matchId);
    const partnerId = match ? match.user_b_id : matchId;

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
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${partnerId}),and(sender_id.eq.${partnerId},recipient_id.eq.${user.id})`)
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

    // Resolve match record if matchId passed instead of user_id
    const { data: matchRow } = await supabase
      .from('ai_matches')
      .select('id, user_b_id, status')
      .or(`id.eq.${targetUserId},user_b_id.eq.${targetUserId}`)
      .eq('user_a_id', user.id)
      .maybeSingle();

    const realTargetId = matchRow ? matchRow.user_b_id : targetUserId;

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
          .update({ status: 'following' })
          .eq('id', matchRow.id);
      }

      // Send notification to target user
      const { data: senderProf } = await supabase
        .from('profiles')
        .select('full_name, username')
        .eq('id', user.id)
        .maybeSingle();

      const senderName = senderProf?.full_name || senderProf?.username || 'A student';

      await supabase.from('notifications').insert({
        user_id: realTargetId,
        type: 'room_invite',
        title: 'New Follower',
        message: `${senderName} started following you as a study partner!`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

    revalidatePath('/ai-matching');
    return { success: true, isFollowing: isFollowingNow };
  } catch (err) {
    console.error('[toggleFollowUser] Exception:', err);
    return { success: false, isFollowing: false, error: err.message || 'Failed to toggle follow status' };
  }
}

