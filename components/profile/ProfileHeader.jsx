"use client";

import React, { useState, useEffect, useTransition } from 'react';
import { Camera, MessageSquare, Calendar, UserCheck, UserPlus, Clock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { startChatWithMatch, inviteToStudy } from '@/app/actions/matching';
import ProfileAvatar from './ProfileAvatar';

export default function ProfileHeader({ isOwnProfile = true, isLoading = false, profile = null }) {
  const router = useRouter();
  const [isFollowing, setIsFollowing] = useState(false);
  const [isPendingReq, setIsPendingReq] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isTransitioning, startTransition] = useTransition();
  const [actionLoading, setActionLoading] = useState(false);

  const userId = profile?.id;

  // Check follow status when viewing another user's profile
  useEffect(() => {
    if (isOwnProfile || !userId) return;

    let isMounted = true;
    async function checkStatus() {
      try {
        const res = await fetch(`/api/users/${userId}/follow-status`);
        const data = await res.json();
        if (isMounted && data) {
          setIsFollowing(Boolean(data.isFollowing));
          setIsPendingReq(Boolean(data.isPending));
        }
      } catch (err) {
        console.error('[ProfileHeader] follow-status error:', err);
      }
    }
    checkStatus();

    return () => {
      isMounted = false;
    };
  }, [isOwnProfile, userId]);

  const handleToggleFollow = async () => {
    if (!userId) return;

    const wasFollowing = isFollowing;
    const wasPending = isPendingReq;

    if (wasFollowing || wasPending) {
      // Unfollow or Cancel Request
      setIsFollowing(false);
      setIsPendingReq(false);

      startTransition(async () => {
        try {
          const res = await fetch(`/api/users/${userId}/follow`, { method: 'DELETE' });
          const data = await res.json();
          if (!res.ok || !data.success) {
            setIsFollowing(wasFollowing);
            setIsPendingReq(wasPending);
          }
        } catch (err) {
          console.error('[ProfileHeader] cancel request error:', err);
          setIsFollowing(wasFollowing);
          setIsPendingReq(wasPending);
        }
      });
    } else {
      // Send Follow Request
      setIsPendingReq(true);

      startTransition(async () => {
        try {
          const res = await fetch(`/api/users/${userId}/follow`, { method: 'POST' });
          const data = await res.json();
          if (!res.ok || !data.success) {
            setIsPendingReq(false);
          } else if (data.isFollowing) {
            setIsFollowing(true);
            setIsPendingReq(false);
          }
        } catch (err) {
          console.error('[ProfileHeader] send follow request error:', err);
          setIsPendingReq(false);
        }
      });
    }
  };

  // Open AI Match Chat Drawer for this user
  const handleOpenChat = () => {
    if (!userId) return;
    router.push(`/ai-matching?chat=${userId}`);
  };

  // Invite to Study Session & open room
  const handleInviteToSession = async () => {
    if (!userId || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await startChatWithMatch(userId);
      if (res?.success && res?.roomId) {
        inviteToStudy(userId, 'Invited you to a study session!');
        router.push(`/study-rooms/${res.roomId}`);
      } else {
        router.push('/study-rooms/new');
      }
    } catch (err) {
      console.error('[ProfileHeader] invite session error:', err);
      router.push('/study-rooms/new');
    } finally {
      setActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8 border-b border-[#2A2D33]">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="w-24 h-24 sm:w-[104px] sm:h-[104px] shrink-0 rounded-full bg-[#1D1D22] border-2 border-[#2A2D33] animate-pulse" />
          <div className="flex flex-col items-center sm:items-start pt-2 gap-3">
            <div className="h-7 w-48 bg-[#1D1D22] rounded animate-pulse" />
            <div className="h-4 w-64 bg-[#1D1D22] rounded animate-pulse" />
            <div className="h-3 w-32 bg-[#1D1D22] rounded animate-pulse mt-1" />
          </div>
        </div>
      </div>
    );
  }

  // Handle display name: fallback to username or formatted handle if full_name is missing
  const rawFullName = profile?.full_name?.trim();
  const rawUsername = profile?.username?.trim();

  const displayName = rawFullName || (rawUsername ? rawUsername.replace(/^@/, '') : 'Student Profile');
  const usernameHandle = rawUsername ? (rawUsername.startsWith('@') ? rawUsername : `@${rawUsername}`) : '';

  const bio = profile?.bio || '';
  const avatarUrl = profile?.avatar_url;
  const memberSince = profile?.created_at
    ? `Member since ${new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`
    : '';

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8 border-b border-[#2A2D33]">
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
        <div className="relative shrink-0">
          <ProfileAvatar src={avatarUrl} name={displayName} alt={displayName} className="w-24 h-24 sm:w-[104px] sm:h-[104px] rounded-full object-cover border-4 border-[#0D0F12] shadow-sm text-3xl" />
          {isOwnProfile && (
            <div
              onClick={() => router.push('/settings')}
              className="absolute bottom-0 right-0 w-8 h-8 flex items-center justify-center rounded-full bg-[#B36357] text-[#0D0F12] border-2 border-[#0D0F12] shadow-md cursor-pointer hover:bg-[#C96C5E] transition-colors"
            >
              <Camera className="w-4 h-4" />
            </div>
          )}
        </div>

        <div className="flex flex-col pt-2">
          <h1 className="text-2xl font-bold text-[#FDFDFD] tracking-tight">{displayName}</h1>
          {usernameHandle && <p className="text-xs text-[#737171] mt-0.5">{usernameHandle}</p>}
          {bio && (
            <p className="text-sm text-[#9E9B9A] mt-1.5 max-w-md">
              {bio}
            </p>
          )}
          {memberSince && (
            <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-3 text-[11px] font-medium text-[#737171]">
              <Calendar className="w-3.5 h-3.5" />
              <span>{memberSince}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center sm:justify-end gap-3 mt-4 sm:mt-0">
        {isOwnProfile ? (
          <Button
            onClick={() => router.push('/settings')}
            variant="outline"
            className="border-[#2A2D33] text-[#FDFDFD] hover:bg-[#2A2D33]/40 h-9 px-4 text-xs font-semibold rounded-lg"
          >
            Edit Profile
          </Button>
        ) : (
          <>
            <button
              onClick={handleToggleFollow}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              disabled={isTransitioning}
              className={`h-9 px-4 text-xs font-semibold rounded-lg flex items-center gap-2 transition-all duration-150 ${
                isFollowing
                  ? isHovered
                    ? 'bg-red-500/15 border border-red-500/40 text-red-400 hover:bg-red-500/25'
                    : 'bg-[#2A2D33]/60 border border-[#2A2D33] text-[#FDFDFD]'
                  : isPendingReq
                  ? isHovered
                    ? 'bg-red-500/15 border border-red-500/40 text-red-400 hover:bg-red-500/25'
                    : 'bg-[#D9A441]/15 border border-[#D9A441]/40 text-[#D9A441]'
                  : 'bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-bold shadow-sm'
              }`}
            >
              {isFollowing ? (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>{isHovered ? 'Unfollow' : 'Following'}</span>
                </>
              ) : isPendingReq ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isHovered ? 'Cancel Request' : 'Requested'}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Follow</span>
                </>
              )}
            </button>

            <Button
              onClick={handleInviteToSession}
              disabled={actionLoading}
              variant="outline"
              className="border-[#2A2D33] text-[#FDFDFD] hover:bg-[#2A2D33]/40 h-9 px-4 text-xs font-semibold rounded-lg flex items-center gap-2"
            >
              {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5 text-[#B36357]" />}
              Invite to session
            </Button>

            <Button
              onClick={handleOpenChat}
              className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-bold h-9 px-4 text-xs rounded-lg flex items-center gap-2 shadow-sm"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#0D0F12]" />
              Message
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
