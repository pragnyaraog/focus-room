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
 * Finds candidate study partners with subject overlap, computes RPC compatibility score,
 * generates Gemini match_reason, and upserts into ai_matches.
 */
export async function generateMatches() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: [], setupRequired: true, error: { message: 'Not authenticated' } };
    }

    // Get current user's preferences
    const { data: userPrefs } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!userPrefs || !userPrefs.subjects || userPrefs.subjects.length === 0) {
      return { data: [], setupRequired: true, error: null };
    }

    // Get user profile for timezone
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('timezone, full_name, username')
      .eq('id', user.id)
      .maybeSingle();

    // Find candidate users with at least one overlapping subject
    const { data: candidates, error: candError } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .neq('user_id', user.id)
      .overlaps('subjects', userPrefs.subjects);

    if (candError) {
      console.error('[generateMatches] Error finding candidates:', candError.message);
      return { data: [], setupRequired: false, error: { message: candError.message } };
    }

    if (!candidates || candidates.length === 0) {
      return { data: [], setupRequired: false, error: null };
    }

    // Fetch candidate profiles for timezone and full_name
    const candidateUserIds = candidates.map((c) => c.user_id);
    const { data: candProfiles } = await supabase
      .from('profiles')
      .select('id, full_name, username, timezone, avatar_url')
      .in('id', candidateUserIds);

    const profileMap = new Map((candProfiles || []).map((p) => [p.id, p]));

    // Fetch candidate topic_scores (from Phase 16) for extra context if available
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

    for (const candidate of candidates) {
      const candId = candidate.user_id;
      const candProfile = profileMap.get(candId) || {};
      const candTopics = topicScoreMap.get(candId) || [];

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

      // Fallback calculation if RPC failed or wasn't executed
      if (sharedSubjects.length === 0) {
        const mySubjectsSet = new Set(userPrefs.subjects || []);
        sharedSubjects = (candidate.subjects || []).filter((s) => mySubjectsSet.has(s));
        const maxLen = Math.max((userPrefs.subjects || []).length, (candidate.subjects || []).length) || 1;
        const overlapRatio = sharedSubjects.length / maxLen;
        const tzMatch = (userProfile?.timezone && candProfile?.timezone && userProfile.timezone === candProfile.timezone) ? 1.0 : 0.3;
        score = Math.round((overlapRatio * 70) + (tzMatch * 30));
      }

      // 2. Check if ai_matches entry already exists for (user_a, user_b)
      const { data: existingMatch } = await supabase
        .from('ai_matches')
        .select('*')
        .eq('user_a_id', user.id)
        .eq('user_b_id', candId)
        .maybeSingle();

      let reasonText = existingMatch?.match_reason || null;

      // Generate AI match_reason via Gemini if missing
      if (!reasonText) {
        try {
          const prompt = `You are an AI study matching assistant for a student platform.
Explain in ONE concise sentence why User A and User B were matched as study partners.

User A:
- Exam: ${userPrefs.exam || 'General'}
- Subjects: ${(userPrefs.subjects || []).join(', ')}
- Timezone: ${userProfile?.timezone || 'GMT+5:30'}
- Goals: ${userPrefs.goals || 'General focus'}

User B (${candProfile.full_name || 'Partner'}):
- Exam: ${candidate.exam || 'General'}
- Subjects: ${(candidate.subjects || []).join(', ')}
- Timezone: ${candProfile.timezone || 'GMT+5:30'}
- Goals: ${candidate.goals || 'General focus'}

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
          reasonText = `Both studying ${sharedSubjects.slice(0, 2).join(' and ') || 'similar topics'} for ${candidate.exam || 'upcoming exams'} with compatible study goals.`;
        }
      }

      // Upsert into ai_matches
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
 * Fetches user's ai_matches with profile data, preferences, strengths, and online status.
 */
export async function getMyMatches(filters = {}) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: [], setupRequired: false, error: { message: 'Not authenticated' } };
    }

    // Check if current user has preferences setup
    const { data: userPrefs } = await supabase
      .from('ai_match_preferences')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!userPrefs || !userPrefs.subjects || userPrefs.subjects.length === 0) {
      return { data: [], setupRequired: true, error: null };
    }

    // Fetch matches from ai_matches where user_a_id = user.id
    let { data: matches, error: matchError } = await supabase
      .from('ai_matches')
      .select('*')
      .eq('user_a_id', user.id)
      .order('compatibility_score', { ascending: false });

    if (matchError) {
      console.error('[getMyMatches] Error:', matchError.message);
      return { data: [], setupRequired: false, error: { message: matchError.message } };
    }

    // If no matches yet, attempt to generate matches once
    if (!matches || matches.length === 0) {
      const genRes = await generateMatches();
      if (genRes.data && genRes.data.length > 0) {
        matches = genRes.data;
      }
    }

    if (!matches || matches.length === 0) {
      return { data: [], setupRequired: false, error: null };
    }

    const candidateIds = matches.map((m) => m.user_b_id);

    // 1. Fetch candidate profiles
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, timezone')
      .in('id', candidateIds);

    const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

    // 2. Fetch candidate match preferences
    const { data: candidatePrefs } = await supabase
      .from('ai_match_preferences')
      .select('user_id, subjects, exam, languages, availability, goals')
      .in('user_id', candidateIds);

    const prefsMap = new Map((candidatePrefs || []).map((cp) => [cp.user_id, cp]));

    // 3. Query online status via active study_sessions (ended_at is null)
    const { data: activeSessions } = await supabase
      .from('study_sessions')
      .select('user_id')
      .in('user_id', candidateIds)
      .is('ended_at', null);

    const onlineUserSet = new Set((activeSessions || []).map((s) => s.user_id));

    // 4. Query candidate topic_scores for Strengths (from Phase 16)
    const { data: topicScores } = await supabase
      .from('topic_scores')
      .select('user_id, subject, topic, score_percentage')
      .in('user_id', candidateIds);

    const strengthsMap = new Map();
    (topicScores || []).forEach((ts) => {
      if (ts.score_percentage >= 70) {
        if (!strengthsMap.has(ts.user_id)) strengthsMap.set(ts.user_id, []);
        strengthsMap.get(ts.user_id).push(ts.topic || ts.subject);
      }
    });

    // Map to student UI objects
    const students = matches.map((m) => {
      const candId = m.user_b_id;
      const prof = profileMap.get(candId) || {};
      const prefs = prefsMap.get(candId) || {};
      const topicStrengths = strengthsMap.get(candId) || [];

      const name = prof.full_name || prof.username || 'Student Partner';
      const subjects = m.shared_subjects && m.shared_subjects.length > 0
        ? m.shared_subjects
        : (prefs.subjects || []);

      const languagesList = Array.isArray(prefs.languages) && prefs.languages.length > 0
        ? prefs.languages.join(', ')
        : 'English';

      let availText = 'Flexible availability';
      if (typeof prefs.availability === 'string' && prefs.availability) {
        availText = prefs.availability;
      } else if (prefs.availability && typeof prefs.availability === 'object') {
        availText = prefs.availability.summary || prefs.availability.text || 'Flexible availability';
      }

      const fallbackStrengths = subjects.length > 0 ? subjects : ['General Study'];
      const strengths = topicStrengths.length > 0 ? topicStrengths : fallbackStrengths;

      return {
        id: String(m.id),
        matchId: String(m.id),
        user_id: candId,
        name,
        match: Math.round(Number(m.compatibility_score) || 0),
        subjects,
        timezone: prof.timezone || 'GMT+5:30',
        exam: prefs.exam || 'JEE / NEET',
        reason: m.match_reason || `Both studying ${subjects.slice(0, 2).join(' and ')} with aligned goals.`,
        online: onlineUserSet.has(candId),
        language: languagesList,
        availability: availText,
        strengths,
        avatarColor: getAvatarGradient(candId),
        status: m.status || 'pending',
      };
    });

    // Apply filters if passed
    let filtered = students;

    if (filters.query) {
      const q = filters.query.toLowerCase();
      filtered = filtered.filter((s) => s.name.toLowerCase().includes(q));
    }

    if (filters.subject && filters.subject !== 'All Subjects') {
      filtered = filtered.filter((s) => s.subjects.includes(filters.subject));
    }

    if (filters.status && filters.status !== 'All Status') {
      if (filters.status === 'Online') {
        filtered = filtered.filter((s) => s.online === true);
      } else if (filters.status === 'Offline') {
        filtered = filtered.filter((s) => s.online === false);
      }
    }

    return { data: filtered, setupRequired: false, error: null };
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
 * Sends a study invitation notification and updates match status.
 */
export async function inviteToStudy(matchId, customMessage) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: 'Not authenticated' };
    }

    // Fetch match details to get candidate user_id
    const { data: match } = await supabase
      .from('ai_matches')
      .select('*')
      .or(`id.eq.${matchId},user_b_id.eq.${matchId}`)
      .eq('user_a_id', user.id)
      .maybeSingle();

    let candId = match?.user_b_id || matchId;

    if (match?.id) {
      // Update status in ai_matches
      await supabase
        .from('ai_matches')
        .update({ status: 'invited' })
        .eq('id', match.id);
    }

    // Get sender profile name
    const { data: senderProfile } = await supabase
      .from('profiles')
      .select('full_name, username')
      .eq('id', user.id)
      .maybeSingle();

    const senderName = senderProfile?.full_name || senderProfile?.username || 'A study partner';

    // Send notification to candidate user
    const notificationPayload = {
      user_id: candId,
      type: 'room_invite',
      title: 'Study Partner Invite',
      message: customMessage || `${senderName} invited you to study together!`,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    await supabase
      .from('notifications')
      .insert(notificationPayload);

    revalidatePath('/ai-matching');
    return { success: true, message: 'Invite sent to candidate!' };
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
