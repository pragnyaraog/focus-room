'use client';

import React, { useState, useMemo, useEffect, useRef, useTransition } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import RoomStats from './RoomStats';
import SearchBar from './SearchBar';
import RoomTabs from './RoomTabs';
import RoomFilters from './RoomFilters';
import RoomCard from './RoomCard';
import SidebarWidgets from './SidebarWidgets';
import { joinRoom, joinRoomByCode, getMyJoinedRoomsAction, getPublicRoomMemberCounts } from '@/app/actions/rooms';
import { getUserRoomStudyTimes } from '@/app/actions/analytics';
import { toast } from '@/components/ui/toast';

const ROOMS_PER_PAGE = 3;

export default function StudyRoomsClient({ initialPublicRooms = [], initialMyRooms = [], viewerUserId = null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('All Rooms');
  const [filters, setFilters] = useState({});

  const [publicRooms, setPublicRooms] = useState(initialPublicRooms);
  const [myRooms, setMyRooms] = useState(initialMyRooms);
  const [roomStudyTimes, setRoomStudyTimes] = useState({});
  const [recentlyJoinedRooms, setRecentlyJoinedRooms] = useState([]);
  const isFetchingRef = useRef(false);

  // Fetch updated user room study times & recently joined rooms
  const refreshData = async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const [timesRes, joinedRes, countsRes] = await Promise.all([
        getUserRoomStudyTimes(),
        getMyJoinedRoomsAction(),
        getPublicRoomMemberCounts(publicRooms.map((room) => room.id)),
      ]);

      if (timesRes?.data) {
        setRoomStudyTimes(timesRes.data);
      }

      // Always update — even if empty (user may have left all rooms)
      if (joinedRes?.data) {
        setRecentlyJoinedRooms(joinedRes.data.slice(0, 5));
        setMyRooms(joinedRes.data);
      }
      if (countsRes?.data) {
        const counts = new Map(countsRes.data.map((row) => [row.room_id, row.member_count]));
        setPublicRooms((current) => {
          const changed = current.some((room) => counts.has(room.id) && room.currentMembers !== counts.get(room.id));
          return changed ? current.map((room) => counts.has(room.id)
            ? { ...room, currentMembers: counts.get(room.id) }
            : room) : current;
        });
      }
    } catch (e) {
      console.error('Failed to refresh rooms data:', e);
    } finally {
      isFetchingRef.current = false;
    }
  };

  // Re-run whenever the pathname changes back to /study-rooms (i.e. user returns from a room)
  useEffect(() => {
    if (pathname === '/study-rooms') {
      refreshData();
    }
  }, [pathname, publicRooms]);

  // Also run on mount and window focus
  useEffect(() => {
    refreshData();
    const onFocus = () => refreshData();
    window.addEventListener('focus', onFocus);
    const timer = window.setInterval(refreshData, 30000);
    return () => { window.removeEventListener('focus', onFocus); window.clearInterval(timer); };
  }, [publicRooms]);

  // Build initial recently joined from myRooms if state empty
  useEffect(() => {
    if (myRooms.length > 0 && recentlyJoinedRooms.length === 0) {
      setRecentlyJoinedRooms(
        myRooms.slice(0, 5).map((r) => ({
          id: r.id,
          name: r.name,
          subject: r.subject,
          lastJoined: r.joinedAt
            ? new Date(r.joinedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
            : 'Recently',
        }))
      );
    }
  }, [myRooms]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Join by Code states
  const [isJoinModalOpen, setIsJoinModalOpen]         = useState(false);
  const [selectedPrivateRoom, setSelectedPrivateRoom] = useState(null);
  const [inputCode, setInputCode]                     = useState('');
  const [joinError, setJoinError]                     = useState('');
  const [joinSuccess, setJoinSuccess]                 = useState('');

  const [, startTransition] = useTransition();

  // Derive rooms list depending on active tab and inject user spent time
  const rooms = useMemo(() => {
    const rawList = activeTab === 'My Rooms' ? myRooms : publicRooms;
    return rawList.map((r) => {
      const spentTime = roomStudyTimes[r.id] || r.timer || r.userSpentTime || '00:00:00';
      return {
        ...r,
        timer: spentTime,
        userSpentTime: spentTime,
      };
    });
  }, [activeTab, publicRooms, myRooms, roomStudyTimes]);

  const subjects = useMemo(() => [...new Set(
    [...publicRooms, ...myRooms].map((room) => room.subject?.trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b)), [publicRooms, myRooms]);
  const languages = useMemo(() => [...new Set(
    [...publicRooms, ...myRooms].map((room) => room.language?.trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b)), [publicRooms, myRooms]);
  const difficulties = useMemo(() => [...new Set(
    [...publicRooms, ...myRooms].map((room) => room.difficulty?.trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b)), [publicRooms, myRooms]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeTab, filters]);

  // Compute stats from real fetched publicRooms data — no hardcoded offsets
  const stats = useMemo(() => {
    // Live Rooms: rooms whose status === 'active' (normaliseRoom sets isLive = status === 'active')
    const liveRooms = publicRooms.filter((r) => r.isLive).length;

    const memberships = publicRooms.reduce((sum, room) => sum + (room.currentMembers || 0), 0);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const roomsCreatedToday = publicRooms.filter((r) => {
      if (!r.created_at) return false;
      return new Date(r.created_at) >= todayStart;
    }).length;

    return { liveRooms, memberships, roomsCreatedToday };
  }, [publicRooms]);

  const filteredRooms = useMemo(() => {
    let result = rooms;

    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (room) =>
          room.name.toLowerCase().includes(q) ||
          room.subject.toLowerCase().includes(q) ||
          room.host.name.toLowerCase().includes(q)
      );
    }

    if (activeTab === 'Live')     result = result.filter((r) => r.isLive);
    if (activeTab === 'Upcoming') result = result.filter((r) => !r.isLive);
    if (activeTab === 'Private')  result = result.filter((r) => r.isPrivate);

    if (filters.subject && filters.subject !== 'All Subjects') {
      result = result.filter((r) => r.subject === filters.subject);
    }
    if (filters.difficulty && filters.difficulty !== 'Any Difficulty') {
      result = result.filter((r) => r.difficulty === filters.difficulty);
    }
    if (filters.language && filters.language !== 'Any Language') {
      result = result.filter((r) => r.language === filters.language);
    }

    return result;
  }, [searchQuery, activeTab, filters, rooms]);

  const totalPages = Math.ceil(filteredRooms.length / ROOMS_PER_PAGE);
  const paginatedRooms = useMemo(() => {
    const startIndex = (currentPage - 1) * ROOMS_PER_PAGE;
    return filteredRooms.slice(startIndex, startIndex + ROOMS_PER_PAGE);
  }, [filteredRooms, currentPage]);

  const handleJoinSuccess = (room) => {
    // Optimistically update the recently joined list immediately
    setRecentlyJoinedRooms((prev) => {
      const filtered = prev.filter((r) => r.id !== room.id);
      return [
        { id: room.id, name: room.name, subject: room.subject, lastJoined: 'Just now' },
        ...filtered,
      ].slice(0, 5);
    });
  };

  const handlePublicJoin = async (room) => {
    const { error } = await joinRoom(room.id);
    if (error) {
      if (error.error === 'not_authenticated') {
          toast({ title: 'Sign in required', description: 'Sign in to join this study room.', variant: 'destructive' });
        return;
      }
      if (error.error === 'room_full') {
        const refreshedCounts = await getPublicRoomMemberCounts([room.id]);
        const currentMembers = refreshedCounts.data?.find((row) => row.room_id === room.id)?.member_count;
        if (Number.isInteger(currentMembers)) {
          setPublicRooms((current) => current.map((entry) => entry.id === room.id ? { ...entry, currentMembers } : entry));
        }
          toast({ title: 'Room full', description: 'This room has reached its member limit.', variant: 'destructive' });
        return;
      }
      toast({ title: 'Could not join room', description: error.message || 'Please try again.', variant: 'destructive' });
      return;
    }

    handleJoinSuccess(room);
    router.push(`/study-rooms/${room.id}`);
  };

  const handleJoinByCodeSubmit = async () => {
    const cleanedCode = inputCode.trim().toUpperCase();

    if (!cleanedCode) {
      setJoinError('Please enter a room code.');
      return;
    }

    setJoinError('');
    setJoinSuccess('Verifying room code...');

    const result = await joinRoomByCode(cleanedCode);

    if (result.error) {
      setJoinSuccess('');
      if (result.error.error === 'not_authenticated') {
        setJoinError('Authentication error: You must be logged in to join a room.');
      } else if (result.error.error === 'room_full') {
        setJoinError('This room is full.');
      } else if (result.error.error === 'not_found') {
        setJoinError('No room found with this code. Please check and try again.');
      } else {
        setJoinError(result.error.message || 'Failed to join room.');
      }
      return;
    }

    setIsJoinModalOpen(false);
    setInputCode('');
    setJoinSuccess('');

    // Redirect to the room page
    router.push(`/study-rooms/${result.data.roomId}`);
  };

  const renderPageNumbers = () => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(
        <button
          key={i}
          onClick={() => setCurrentPage(i)}
          className={`h-9 w-9 flex items-center justify-center rounded-lg border text-xs font-semibold transition-all duration-200 ${
            currentPage === i
              ? 'bg-accent text-white border-accent shadow-md shadow-accent/20'
              : 'bg-surface border-[#2A2D33] text-ink-secondary hover:text-ink hover:bg-white/[0.04]'
          }`}
        >
          {i}
        </button>
      );
    }
    return pages;
  };

  return (
    <div className="max-w-workspace mx-auto p-4 lg:p-8 space-y-8 pb-20">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-ink">Study Rooms</h1>
          <p className="text-sm text-ink-muted mt-1">
            Discover, join, or host collaborative study sessions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <SearchBar value={searchQuery} onChange={setSearchQuery} />
          <button
            onClick={() => {
              setSelectedPrivateRoom(null);
              setIsJoinModalOpen(true);
              setInputCode('');
              setJoinError('');
              setJoinSuccess('');
            }}
            className="hidden md:block px-4 py-2 bg-[#2A2D33] hover:bg-[#3A3D43] text-ink text-sm font-medium rounded-lg transition-colors"
          >
            Join by Code
          </button>
          <Link href="/study-rooms/new">
            <button className="hidden md:block px-4 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-colors shadow-lg shadow-accent/20">
              + Create Room
            </button>
          </Link>
        </div>
      </div>

      {/* Quick Stats */}
      <RoomStats
        liveRooms={stats.liveRooms}
        memberships={stats.memberships}
        roomsCreatedToday={stats.roomsCreatedToday}
      />

      {/* Main 70/30 Layout */}
      <div className="flex flex-col xl:flex-row gap-8 items-start">

        {/* LEFT COLUMN: Room Discovery (70%) */}
        <div className="flex-1 w-full min-w-0">
          <RoomTabs activeTab={activeTab} setActiveTab={setActiveTab} />
          <RoomFilters filters={filters} setFilters={setFilters} subjects={subjects} languages={languages} difficulties={difficulties} />

          {paginatedRooms.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {paginatedRooms.map((room) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    onJoinPrivate={(r) => {
                      setSelectedPrivateRoom(r);
                      setIsJoinModalOpen(true);
                      setInputCode('');
                      setJoinError('');
                      setJoinSuccess('');
                    }}
                    onJoinSuccess={handlePublicJoin}
                  />
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-8 pt-6 border-t border-[#2A2D33]/40 animate-fade-in">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="h-9 w-9 flex items-center justify-center rounded-lg border border-[#2A2D33] text-xs font-semibold bg-surface text-ink-secondary hover:text-ink hover:bg-white/[0.04] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-surface disabled:hover:text-ink-secondary transition-all"
                  >
                    &lt;
                  </button>
                  {renderPageNumbers()}
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="h-9 w-9 flex items-center justify-center rounded-lg border border-[#2A2D33] text-xs font-semibold bg-surface text-ink-secondary hover:text-ink hover:bg-white/[0.04] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-surface disabled:hover:text-ink-secondary transition-all"
                  >
                    &gt;
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center p-12 border border-[#2A2D33] border-dashed rounded-xl bg-surface/50">
              <p className="text-ink-secondary text-sm">
                No rooms found matching your criteria.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilters({});
                  setActiveTab('All Rooms');
                }}
                className="mt-4 text-accent hover:text-accent-hover text-sm font-medium transition-colors"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Widgets (30%) */}
        <div className="w-full xl:w-[320px] shrink-0 space-y-6">
          <SidebarWidgets
            searchQuery={searchQuery}
            rooms={rooms}
            recentlyJoinedRooms={recentlyJoinedRooms}
          />
        </div>

      </div>

      {/* Join by Code Modal */}
      {isJoinModalOpen && (
        <div className="fixed inset-0 bg-canvas/80 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in p-4">
          <div className="bg-surface border border-[#2A2D33] p-6 rounded-xl max-w-md w-full space-y-4 shadow-2xl relative">
            <h3 className="text-lg font-heading font-semibold text-ink">
              {selectedPrivateRoom ? `Join Private Room: ${selectedPrivateRoom.name}` : 'Join Study Room'}
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              {selectedPrivateRoom
                ? `Enter the room code for "${selectedPrivateRoom.name}" to connect.`
                : 'Enter the room code to instantly connect to a private or public study session.'}
            </p>
            <div className="space-y-2">
              <input
                type="text"
                value={inputCode}
                onChange={(e) => {
                  setInputCode(e.target.value.toUpperCase());
                  setJoinError('');
                }}
                className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3.5 py-2.5 text-sm text-ink placeholder-ink-muted focus:border-accent focus:outline-none transition-colors"
                placeholder={selectedPrivateRoom ? 'Enter code' : 'Enter room code'}
                maxLength={10}
                onKeyDown={(e) => { if (e.key === 'Enter') handleJoinByCodeSubmit(); }}
              />
              {joinError  && <p className="text-xs text-red-500 font-semibold">{joinError}</p>}
              {joinSuccess && <p className="text-xs text-green-500 font-semibold">{joinSuccess}</p>}
            </div>
            <div className="flex items-center gap-3 pt-2 justify-end">
              <button
                type="button"
                onClick={() => setIsJoinModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-ink-secondary hover:text-ink hover:bg-white/[0.04] rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleJoinByCodeSubmit}
                className="px-4 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-lg transition-colors"
              >
                Join Room
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
