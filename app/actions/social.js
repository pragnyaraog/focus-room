'use server';

import { isUuid } from '@/lib/security/access';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

/**
 * Get follower and following counts for a given user.
 * @param {string} targetUserId
 * @returns {Promise<{ data: { followingCount: number, followersCount: number }|null, error: string|null }>}
 */
export async function getFollowStats(targetUserId) {
  if (!targetUserId) {
    return { data: { followingCount: 0, followersCount: 0 }, error: 'User ID required' };
  }

  const supabase = await createClient();

  try {
    const [followingRes, followersRes] = await Promise.all([
      supabase
        .from('user_followers')
        .select('id', { count: 'exact', head: true })
        .eq('follower_id', targetUserId).eq('status', 'accepted'),
      supabase
        .from('user_followers')
        .select('id', { count: 'exact', head: true })
        .eq('following_id', targetUserId).eq('status', 'accepted'),
    ]);

    const followingCount = followingRes.count || 0;
    const followersCount = followersRes.count || 0;

    return {
      data: { followingCount, followersCount },
      error: null,
    };
  } catch (err) {
    console.error('[getFollowStats] Exception:', err);
    return { data: { followingCount: 0, followersCount: 0 }, error: err.message };
  }
}

/**
 * Get list of users that targetUserId is following.
 * Also checks if the current authenticated user (viewer) follows each returned user.
 * @param {string} targetUserId
 * @returns {Promise<{ data: Array<object>|null, error: string|null }>}
 */
export async function getFollowingList(targetUserId) {
  if (!targetUserId) {
    return { data: [], error: 'User ID required' };
  }

  const supabase = await createClient();
  const { data: { user: currentUser } } = await supabase.auth.getUser();

  try {
    // 1. Fetch user_followers rows where follower_id = targetUserId
    const { data: follows, error: followsErr } = await supabase
      .from('user_followers')
      .select('following_id, created_at')
      .eq('follower_id', targetUserId)
      .order('created_at', { ascending: false });

    if (followsErr) {
      console.error('[getFollowingList] Error fetching follows:', followsErr);
      return { data: [], error: followsErr.message };
    }

    if (!follows || follows.length === 0) {
      return { data: [], error: null };
    }

    const followingIds = follows.map(f => f.following_id).filter(Boolean);

    // 2. Fetch profiles for those IDs
    const { data: profiles, error: profilesErr } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, bio')
      .in('id', followingIds);

    if (profilesErr) {
      console.error('[getFollowingList] Error fetching profiles:', profilesErr);
      return { data: [], error: profilesErr.message };
    }

    // 3. If viewer is logged in, check which of these profiles the viewer follows
    let viewerFollowingSet = new Set();
    if (currentUser?.id && followingIds.length > 0) {
      const { data: viewerFollows } = await supabase
        .from('user_followers')
        .select('following_id')
        .eq('follower_id', currentUser.id)
        .in('following_id', followingIds);

      if (viewerFollows) {
        viewerFollowingSet = new Set(viewerFollows.map(vf => vf.following_id));
      }
    }

    const profileMap = new Map((profiles || []).map(p => [p.id, p]));

    const result = followingIds
      .map(id => profileMap.get(id))
      .filter(Boolean)
      .map(p => ({
        ...p,
        isFollowing: viewerFollowingSet.has(p.id),
        isSelf: currentUser?.id === p.id,
      }));

    return { data: result, error: null };
  } catch (err) {
    console.error('[getFollowingList] Exception:', err);
    return { data: null, error: err.message || 'Failed to load following list' };
  }
}

/**
 * Get list of users that follow targetUserId.
 * Also checks if the current authenticated user (viewer) follows each returned user.
 * @param {string} targetUserId
 * @returns {Promise<{ data: Array<object>|null, error: string|null }>}
 */
export async function getFollowersList(targetUserId) {
  if (!targetUserId) {
    return { data: [], error: 'User ID required' };
  }

  const supabase = await createClient();
  const { data: { user: currentUser } } = await supabase.auth.getUser();

  try {
    // 1. Fetch user_followers rows where following_id = targetUserId
    const { data: follows, error: followsErr } = await supabase
      .from('user_followers')
      .select('follower_id, created_at')
      .eq('following_id', targetUserId)
      .order('created_at', { ascending: false });

    if (followsErr) {
      console.error('[getFollowersList] Error fetching followers:', followsErr);
      return { data: [], error: followsErr.message };
    }

    if (!follows || follows.length === 0) {
      return { data: [], error: null };
    }

    const followerIds = follows.map(f => f.follower_id).filter(Boolean);

    // 2. Fetch profiles for those IDs
    const { data: profiles, error: profilesErr } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, bio')
      .in('id', followerIds);

    if (profilesErr) {
      console.error('[getFollowersList] Error fetching profiles:', profilesErr);
      return { data: [], error: profilesErr.message };
    }

    // 3. If viewer is logged in, check which of these profiles the viewer follows
    let viewerFollowingSet = new Set();
    if (currentUser?.id && followerIds.length > 0) {
      const { data: viewerFollows } = await supabase
        .from('user_followers')
        .select('following_id')
        .eq('follower_id', currentUser.id)
        .in('following_id', followerIds);

      if (viewerFollows) {
        viewerFollowingSet = new Set(viewerFollows.map(vf => vf.following_id));
      }
    }

    const profileMap = new Map((profiles || []).map(p => [p.id, p]));

    const result = followerIds
      .map(id => profileMap.get(id))
      .filter(Boolean)
      .map(p => ({
        ...p,
        isFollowing: viewerFollowingSet.has(p.id),
        isSelf: currentUser?.id === p.id,
      }));

    return { data: result, error: null };
  } catch (err) {
    console.error('[getFollowersList] Exception:', err);
    return { data: null, error: err.message || 'Failed to load followers list' };
  }
}

/**
 * Toggle follow/unfollow for a target user by current authenticated user.
 * @param {string} targetUserId
 * @returns {Promise<{ success: boolean, isFollowing: boolean, error?: string }>}
 */
export async function toggleFollowUser(targetUserId) {
  if (!isUuid(targetUserId)) return { success: false, error: 'Invalid profile.' };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id === targetUserId) return { success: false, error: 'Follow unavailable.' };

  const { data: relationship, error } = await supabase.from('user_followers')
    .select('id').eq('follower_id', user.id).eq('following_id', targetUserId).maybeSingle();
  if (error) return { success: false, error: 'Could not load the follow request.' };
  const result = relationship
    ? await supabase.from('user_followers').delete().eq('id', relationship.id)
    : await supabase.from('user_followers').insert({
      follower_id: user.id, following_id: targetUserId, status: 'pending',
    });
  if (result.error) return { success: false, error: 'Could not update the follow request.' };

  revalidatePath('/profile');
  revalidatePath(`/profile/${targetUserId}`);
  return { success: true, isFollowing: false, isPending: !relationship };
}

export async function respondToFollowRequest(notificationId, actionType) {
  if (!isUuid(notificationId) || !['accept', 'decline'].includes(actionType)) {
    return { success: false, error: 'Invalid follow response.' };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('respond_focusroom_follow', {
    p_notification: notificationId, p_accept: actionType === 'accept',
  });
  if (error) return { success: false, error: 'Follow request unavailable.' };
  revalidatePath('/notifications');
  revalidatePath('/profile');
  return { success: true, action: actionType === 'accept' ? 'accepted' : 'declined' };
}

export async function getFriendsDirectory(query = '') {
  const supabase = await createClient();
  const normalized = typeof query === 'string' ? query.trim().slice(0, 80) : '';
  if (normalized && normalized.length < 2) return { data: [], error: null };
  const { data, error } = await supabase.rpc('focusroom_friend_directory', { p_query: normalized });
  if (error) {
    console.error('[social.getFriendsDirectory] RPC failed', {
      code: error.code || 'unknown',
      message: error.message || 'No database error message was provided.',
    });
    const missingRpc = error.code === 'PGRST202' || error.code === '42883';
    return {
      data: [],
      error: missingRpc
        ? 'The Friends database RPC is unavailable. Apply or reload the Friends migration, then retry.'
        : 'Friends are temporarily unavailable.',
      code: error.code || 'unknown',
    };
  }
  return { data: data || [], error: null };
}

export async function requestFriend(targetUserId) {
  if (!isUuid(targetUserId)) return { success: false, error: 'Invalid profile.' };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id === targetUserId) return { success: false, error: 'Sign in to send a friend request.' };
  const { error } = await supabase.from('user_followers').insert({
    follower_id: user.id, following_id: targetUserId, status: 'pending',
  });
  if (error) return { success: false, error: 'Could not send that request.' };
  revalidatePath('/dashboard');
  return { success: true };
}

export async function removeFriend(targetUserId) {
  if (!isUuid(targetUserId)) return { success: false, error: 'Invalid profile.' };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Sign in to manage friends.' };
  const { data, error } = await supabase.from('user_followers').select('id')
    .or(`and(follower_id.eq.${user.id},following_id.eq.${targetUserId}),and(follower_id.eq.${targetUserId},following_id.eq.${user.id})`);
  if (error) return { success: false, error: 'Could not load that connection.' };
  if (data?.length) {
    const removed = await supabase.from('user_followers').delete().in('id', data.map((row) => row.id));
    if (removed.error) return { success: false, error: 'Could not remove that connection.' };
  }
  revalidatePath('/dashboard');
  return { success: true };
}

export async function setMyPresence(isOnline, roomId = null) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('focusroom_set_presence', { p_online: Boolean(isOnline), p_room: roomId });
  return { success: !error, error: error ? 'Presence could not be updated.' : null };
}

export async function inviteFriendToRoom(roomId, friendId) {
  if (!isUuid(roomId) || !isUuid(friendId)) return { success: false, error: 'Invalid room invitation.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('focusroom_invite_friend', { p_room: roomId, p_friend: friendId });
  if (error) return { success: false, error: 'You can invite accepted friends from a room you belong to.' };
  if (data !== true) return { success: false, error: 'This friend is not accepting room invitations right now.' };
  revalidatePath('/notifications');
  return { success: true };
}
