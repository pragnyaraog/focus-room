import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * GET /api/users/:userId/follow-status
 * Get follow status & relationship counts for :userId.
 */
export async function GET(request, context) {
  const params = await context.params;
  const userId = params?.userId;

  const supabase = await createClient();
  const { data: { user: currentUser } } = await supabase.auth.getUser();

  if (!userId) {
    return NextResponse.json(
      { isFollowing: false, isPending: false, followersCount: 0, followingCount: 0 },
      { status: 400 }
    );
  }

  try {
    const [followersRes, followingRes, followRowRes] = await Promise.all([
      supabase
        .from('user_followers')
        .select('id', { count: 'exact', head: true })
        .eq('following_id', userId)
        .or('status.eq.accepted,status.is.null'),
      supabase
        .from('user_followers')
        .select('id', { count: 'exact', head: true })
        .eq('follower_id', userId)
        .or('status.eq.accepted,status.is.null'),
      currentUser?.id
        ? supabase
            .from('user_followers')
            .select('id, status')
            .eq('follower_id', currentUser.id)
            .eq('following_id', userId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const followersCount = followersRes.count || 0;
    const followingCount = followingRes.count || 0;
    const followRow = followRowRes?.data;

    const isFollowing = Boolean(followRow && (followRow.status === 'accepted' || !followRow.status));
    const isPending = Boolean(followRow && followRow.status === 'pending');

    return NextResponse.json({
      isFollowing,
      isPending,
      followersCount,
      followingCount,
    });
  } catch (err) {
    console.error('[GET /api/users/[userId]/follow-status] Exception:', err);
    return NextResponse.json(
      { isFollowing: false, isPending: false, followersCount: 0, followingCount: 0 },
      { status: 500 }
    );
  }
}
