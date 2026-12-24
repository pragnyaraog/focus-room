"use client";

import React, { useState, useEffect, useTransition, useCallback } from 'react';
import { X, Search, UserCheck, UserPlus, Users, AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import ProfileAvatar from './ProfileAvatar';

export default function FollowModal({
  isOpen,
  onClose,
  mode = 'following', // 'following' | 'followers'
  targetUserId,
  onCountChange,
}) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [, startTransition] = useTransition();

  const isFollowingMode = mode === 'following';
  const title = isFollowingMode ? 'Following' : 'Followers';

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch profiles from REST API endpoint
  const loadData = useCallback(async () => {
    if (!isOpen || !targetUserId) return;

    setLoading(true);
    setError(null);

    try {
      const endpointMode = isFollowingMode ? 'following' : 'followers';
      const url = `/api/users/${targetUserId}/${endpointMode}?page=${page}&limit=50&search=${encodeURIComponent(debouncedSearch)}`;

      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch profiles');
      }

      setItems(data.users || []);
      setTotalCount(data.total || (data.users ? data.users.length : 0));
    } catch (err) {
      console.error('[FollowModal] API error:', err);
      setError(err.message || 'Failed to load user list.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isOpen, targetUserId, isFollowingMode, page, debouncedSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setDebouncedSearch('');
      setPage(1);
    }
  }, [isOpen, mode]);

  // Handle ESC key press to close modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleToggleFollow = async (e, targetUser) => {
    e.stopPropagation(); // Don't trigger navigation on card click

    const previousItems = [...items];
    const newIsFollowing = !targetUser.isFollowing;

    // Optimistically update local items state
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === targetUser.id) {
          return { ...item, isFollowing: newIsFollowing };
        }
        return item;
      })
    );

    // Notify parent to optimistically adjust count if applicable
    if (onCountChange) {
      onCountChange(targetUser.id, newIsFollowing);
    }

    startTransition(async () => {
      try {
        const method = newIsFollowing ? 'POST' : 'DELETE';
        const res = await fetch(`/api/users/${targetUser.id}/follow`, { method });
        const data = await res.json();

        if (!res.ok || !data.success) {
          // Rollback optimistic state if failed
          setItems(previousItems);
          if (onCountChange) {
            onCountChange(targetUser.id, targetUser.isFollowing);
          }
        }
      } catch (err) {
        console.error('[FollowModal] toggle follow error:', err);
        setItems(previousItems);
        if (onCountChange) {
          onCountChange(targetUser.id, targetUser.isFollowing);
        }
      }
    });
  };

  const handleCardClick = (userId) => {
    onClose();
    router.push(`/profile/${userId}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0D0F12]/80 backdrop-blur-md animate-in fade-in duration-200">
      {/* Overlay backdrop */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Modal Container */}
      <div className="relative w-full max-w-lg bg-[#16191E] border border-[#2A2D33] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] z-10 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2A2D33] bg-[#1D1D22]/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#B36357]/10 flex items-center justify-center text-[#B36357]">
              <Users className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#FDFDFD] tracking-tight leading-tight">
                {title}
              </h2>
              <p className="text-xs font-semibold text-[#737171]">
                {loading
                  ? 'Loading profiles...'
                  : `${totalCount} ${totalCount === 1 ? 'user' : 'users'}`}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#737171] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/60 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b border-[#2A2D33] bg-[#16191E] shrink-0">
          <div className="relative flex items-center">
            <Search className="absolute left-3.5 w-4 h-4 text-[#737171]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${title.toLowerCase()} by name or username...`}
              className="w-full bg-[#0D0F12] border border-[#2A2D33] focus:border-[#B36357] text-[#FDFDFD] text-xs placeholder-[#737171] pl-10 pr-4 py-2.5 rounded-xl outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 text-xs text-[#737171] hover:text-[#FDFDFD]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 custom-scrollbar">
          {/* Loading State */}
          {loading && (
            <div className="space-y-3 py-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={`skel-${i}`}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#1D1D22]/40 border border-[#2A2D33]/40 animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-[#2A2D33]/60" />
                    <div className="space-y-2">
                      <div className="w-28 h-3.5 bg-[#2A2D33]/60 rounded" />
                      <div className="w-20 h-2.5 bg-[#2A2D33]/40 rounded" />
                    </div>
                  </div>
                  <div className="w-20 h-8 bg-[#2A2D33]/60 rounded-lg" />
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {!loading && error && (
            <div className="flex flex-col items-center justify-center text-center p-8 border border-red-500/20 bg-red-500/5 rounded-2xl">
              <AlertCircle className="w-10 h-10 text-red-400 mb-3" />
              <p className="text-sm font-semibold text-red-200">{error}</p>
              <button
                onClick={loadData}
                className="mt-4 px-4 py-2 text-xs font-semibold bg-[#2A2D33] text-[#FDFDFD] hover:bg-[#343840] rounded-xl transition-colors"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Empty State (No users at all) */}
          {!loading && !error && totalCount === 0 && !debouncedSearch && (
            <div className="flex flex-col items-center justify-center text-center py-12 px-6">
              <div className="w-16 h-16 rounded-full bg-[#1D1D22] border border-[#2A2D33] flex items-center justify-center text-[#737171] mb-4">
                <Users className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-[#FDFDFD] mb-1">
                {isFollowingMode ? 'Not following anyone yet' : 'No followers yet'}
              </h3>
              <p className="text-xs text-[#9E9B9A] max-w-xs leading-relaxed">
                {isFollowingMode
                  ? 'Explore study rooms and AI matching to connect with study partners!'
                  : 'Share your profile and join study sessions to build your network!'}
              </p>
            </div>
          )}

          {/* Search Empty State */}
          {!loading && !error && items.length === 0 && debouncedSearch && (
            <div className="flex flex-col items-center justify-center text-center py-10 px-6">
              <p className="text-sm font-semibold text-[#FDFDFD]">No matches found</p>
              <p className="text-xs text-[#737171] mt-1">
                No user matching &quot;{debouncedSearch}&quot; in your {title.toLowerCase()}.
              </p>
            </div>
          )}

          {/* User List Items */}
          {!loading &&
            !error &&
            items.map((user) => {
              const isHovered = hoveredId === user.id;

              return (
                <div
                  key={user.id}
                  onClick={() => handleCardClick(user.id)}
                  className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl bg-[#1D1D22]/40 hover:bg-[#1D1D22] border border-[#2A2D33]/40 hover:border-[#2A2D33] cursor-pointer transition-all duration-200"
                >
                  {/* Left: Avatar + Info */}
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div className="relative shrink-0">
                      <ProfileAvatar src={user.avatar} name={user.name} alt={user.name || 'User avatar'} className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border border-[#2A2D33] group-hover:border-[#B36357]/50 transition-colors text-xs" />
                    </div>

                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-[#FDFDFD] group-hover:text-[#B36357] transition-colors truncate">
                        {user.name || 'Anonymous User'}
                      </h4>
                      {user.username && (
                        <p className="text-[11px] font-medium text-[#737171] truncate">
                          {user.username.startsWith('@') ? user.username : `@${user.username}`}
                        </p>
                      )}
                      {user.bio && (
                        <p className="text-[11px] text-[#9E9B9A] truncate max-w-[200px] sm:max-w-xs mt-0.5">
                          {user.bio}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Follow / Following Action Button */}
                  {!user.isSelf && (
                    <button
                      onClick={(e) => handleToggleFollow(e, user)}
                      onMouseEnter={() => setHoveredId(user.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className={`shrink-0 h-8 px-3.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all duration-150 ${
                        user.isFollowing
                          ? isHovered
                            ? 'bg-red-500/15 border border-red-500/40 text-red-400 hover:bg-red-500/25'
                            : 'bg-[#2A2D33]/60 border border-[#2A2D33] text-[#FDFDFD]'
                          : 'bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-bold shadow-sm'
                      }`}
                    >
                      {user.isFollowing ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{isHovered ? 'Unfollow' : 'Following'}</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
