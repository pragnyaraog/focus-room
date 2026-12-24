import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * GET /api/users/:userId/following
 * Fetch all users whom :userId is following (accepted status).
 */
export async function GET(request, context) {
  const params = await context.params;
  const userId = params?.userId;

  const { searchParams } = new URL(request.url);

  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '20', 10)));
  const search = (searchParams.get('search') || '').trim();

  const offset = (page - 1) * limit;

  const supabase = await createClient();
  const { data: { user: currentUser } } = await supabase.auth.getUser();

  if (!userId) {
    return NextResponse.json(
      { success: false, error: 'User ID is required' },
      { status: 400 }
    );
  }

  try {
    // 1. Fetch user_followers where follower_id = userId and status is accepted
    const { data: follows, error: followsErr } = await supabase
      .from('user_followers')
      .select('following_id')
      .eq('follower_id', userId)
      .or('status.eq.accepted,status.is.null');

    if (followsErr) {
      console.error('[GET /api/users/[userId]/following] Error:', followsErr);
      return NextResponse.json(
        { success: false, error: followsErr.message },
        { status: 500 }
      );
    }

    if (!follows || follows.length === 0) {
      return NextResponse.json({
        success: true,
        users: [],
        total: 0,
        page,
        limit,
      });
    }

    const followingIds = follows.map((f) => f.following_id).filter(Boolean);

    // 2. Query profiles with optional search & pagination
    let query = supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, bio', { count: 'exact' })
      .in('id', followingIds);

    if (search) {
      query = query.or(`full_name.ilike.%${search}%,username.ilike.%${search}%`);
    }

    query = query.range(offset, offset + limit - 1);

    const { data: profiles, count: totalCount, error: profilesErr } = await query;

    if (profilesErr) {
      console.error('[GET /api/users/[userId]/following] Profiles error:', profilesErr);
      return NextResponse.json(
        { success: false, error: profilesErr.message },
        { status: 500 }
      );
    }

    // 3. Determine if current viewer follows each profile
    let viewerFollowingSet = new Set();
    if (currentUser?.id && profiles && profiles.length > 0) {
      const pageProfileIds = profiles.map((p) => p.id);
      const { data: viewerFollows } = await supabase
        .from('user_followers')
        .select('following_id')
        .eq('follower_id', currentUser.id)
        .or('status.eq.accepted,status.is.null')
        .in('following_id', pageProfileIds);

      if (viewerFollows) {
        viewerFollowingSet = new Set(viewerFollows.map((vf) => vf.following_id));
      }
    }

    const formattedUsers = (profiles || []).map((p) => ({
      id: p.id,
      name: p.full_name || 'Anonymous User',
      username: p.username ? `@${p.username}` : '',
      avatar: p.avatar_url || '',
      bio: p.bio || '',
      isFollowing: viewerFollowingSet.has(p.id),
      isSelf: currentUser?.id === p.id,
    }));

    return NextResponse.json({
      success: true,
      users: formattedUsers,
      total: totalCount || 0,
      page,
      limit,
    });
  } catch (err) {
    console.error('[GET /api/users/[userId]/following] Exception:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
