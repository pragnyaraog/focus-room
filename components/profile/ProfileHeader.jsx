"use client";

import React from 'react';
import { Camera, MessageSquare, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';

export default function ProfileHeader({ isOwnProfile = true, isLoading = false, profile = null }) {
  const router = useRouter();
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

  const fullName = profile?.full_name || '';
  const username = profile?.username ? `@${profile.username}` : '';
  const bio = profile?.bio || '';
  const avatarUrl = profile?.avatar_url;
  const memberSince = profile?.created_at
    ? `Member since ${new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`
    : '';

  const initials = fullName
    ? fullName.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8 border-b border-[#2A2D33]">
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
        <div className="relative shrink-0">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={fullName}
              className="w-24 h-24 sm:w-[104px] sm:h-[104px] rounded-full object-cover border-4 border-[#0D0F12] shadow-sm"
            />
          ) : (
            <div className="w-24 h-24 sm:w-[104px] sm:h-[104px] rounded-full flex items-center justify-center bg-gradient-to-br from-[#B36357] to-[#6366F1] text-[#FDFDFD] text-3xl font-bold border-4 border-[#0D0F12] shadow-sm">
              {initials}
            </div>
          )}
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
          <h1 className="text-2xl font-bold text-[#FDFDFD] tracking-tight">{fullName}</h1>
          {username && <p className="text-xs text-[#737171] mt-0.5">{username}</p>}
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
            <Button variant="outline" className="border-[#2A2D33] text-[#FDFDFD] hover:bg-[#2A2D33]/40 h-9 px-4 text-xs font-semibold rounded-lg">
              Invite to session
            </Button>
            <Button className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] h-9 px-4 text-xs font-semibold rounded-lg flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5" />
              Message
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

