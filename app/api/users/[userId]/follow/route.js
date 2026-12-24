import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * Helper to fetch updated follower and following counts (accepted only).
 */
async function fetchCounts(supabase, targetUserId, authUserId) {
  const [followersRes, followingRes] = await Promise.all([
    supabase
      .from('user_followers')
      .select('id', { count: 'exact', head: true })
      .eq('following_id', targetUserId)
      .or('status.eq.accepted,status.is.null'),
    supabase
      .from('user_followers')
      .select('id', { count: 'exact', head: true })
      .eq('follower_id', authUserId)
      .or('status.eq.accepted,status.is.null'),
  ]);

  return {
    followersCount: followersRes.count || 0,
    followingCount: followingRes.count || 0,
  };
}

/**
 * POST /api/users/:userId/follow
 * Send follow request to user.
 */
export async function POST(request, context) {
  const params = await context.params;
  const userId = params?.userId;

  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();

  if (authErr || !user) {
    return NextResponse.json(
      { success: false, error: 'Authentication required' },
      { status: 401 }
    );
  }

  if (!userId) {
    return NextResponse.json(
      { success: false, error: 'User ID is required' },
      { status: 400 }
    );
  }

  // Prevent self-follow
  if (user.id === userId) {
    return NextResponse.json(
      { success: false, error: 'You cannot follow yourself' },
      { status: 400 }
    );
  }

  try {
    // Check if relationship already exists
    const { data: existing } = await supabase
      .from('user_followers')
      .select('id, status')
      .eq('follower_id', user.id)
      .eq('following_id', userId)
      .maybeSingle();

    if (existing) {
      const counts = await fetchCounts(supabase, userId, user.id);
      const isAccepted = existing.status === 'accepted' || !existing.status;
      return NextResponse.json({
        success: true,
        message: isAccepted ? 'Already following user' : 'Follow request already pending',
        isFollowing: isAccepted,
        isPending: !isAccepted,
        followersCount: counts.followersCount,
        followingCount: counts.followingCount,
      });
    }

    // Insert relationship with status = 'pending'
    const { error: insErr } = await supabase
      .from('user_followers')
      .insert({
        follower_id: user.id,
        following_id: userId,
        status: 'pending',
      });

    if (insErr) {
      console.error('[POST /api/users/[userId]/follow] Insert error:', insErr);
      return NextResponse.json(
        { success: false, error: insErr.message || 'Failed to send follow request' },
        { status: 500 }
      );
    }

    const counts = await fetchCounts(supabase, userId, user.id);

    return NextResponse.json({
      success: true,
      message: 'Follow request sent successfully',
      isFollowing: false,
      isPending: true,
      followersCount: counts.followersCount,
      followingCount: counts.followingCount,
    });
  } catch (err) {
    console.error('[POST /api/users/[userId]/follow] Exception:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/users/:userId/follow
 * Unfollow or cancel follow request.
 */
export async function DELETE(request, context) {
  const params = await context.params;
  const userId = params?.userId;

  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();

  if (authErr || !user) {
    return NextResponse.json(
      { success: false, error: 'Authentication required' },
      { status: 401 }
    );
  }

  if (!userId) {
    return NextResponse.json(
      { success: false, error: 'User ID is required' },
      { status: 400 }
    );
  }

  try {
    const { error: delErr } = await supabase
      .from('user_followers')
      .delete()
      .eq('follower_id', user.id)
      .eq('following_id', userId);

    if (delErr) {
      console.error('[DELETE /api/users/[userId]/follow] Delete error:', delErr);
      return NextResponse.json(
        { success: false, error: delErr.message || 'Failed to unfollow user' },
        { status: 500 }
      );
    }

    const counts = await fetchCounts(supabase, userId, user.id);

    return NextResponse.json({
      success: true,
      message: 'Unfollowed / canceled request successfully',
      isFollowing: false,
      isPending: false,
      followersCount: counts.followersCount,
      followingCount: counts.followingCount,
    });
  } catch (err) {
    console.error('[DELETE /api/users/[userId]/follow] Exception:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
