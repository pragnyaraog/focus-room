'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import RoomStats from '../../../components/study-rooms/RoomStats';
import SearchBar from '../../../components/study-rooms/SearchBar';
import RoomTabs from '../../../components/study-rooms/RoomTabs';
import RoomFilters from '../../../components/study-rooms/RoomFilters';
import RoomCard from '../../../components/study-rooms/RoomCard';
import SidebarWidgets from '../../../components/study-rooms/SidebarWidgets';
import { dummyRooms, recentlyJoined } from '../../../components/study-rooms/data/study-rooms-data';

const ROOMS_PER_PAGE = 3;

export default function StudyRoomsPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('All Rooms');
  const [filters, setFilters] = useState({});
  const [rooms, setRooms] = useState(dummyRooms);

  // Dynamic state for recently joined rooms list
  const [recentlyJoinedRooms, setRecentlyJoinedRooms] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);

  // Join by Code states
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [selectedPrivateRoom, setSelectedPrivateRoom] = useState(null);
  const [inputCode, setInputCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joinSuccess, setJoinSuccess] = useState('');

  // Load custom rooms + recently joined list on mount
  useEffect(() => {
    try {
      // 1. Custom rooms
      const stored = localStorage.getItem('custom_study_rooms');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setRooms([...parsed, ...dummyRooms]);
        }
      }

      // 2. Recently joined list
      const storedRecent = localStorage.getItem('recently_joined_rooms');
      if (storedRecent) {
        const parsedRecent = JSON.parse(storedRecent);
        if (Array.isArray(parsedRecent)) {
          setRecentlyJoinedRooms(
            [...parsedRecent, ...recentlyJoined]
              .filter((v, i, a) => a.findIndex((t) => t.id === v.id) === i)
              .slice(0, 4)
          );
          return;
        }
      }
    } catch {
      // ignore parse errors
    }
    setRecentlyJoinedRooms(recentlyJoined.slice(0, 4));
  }, []);

  // Handler to update the Recently Joined list in localStorage and state
  const handleJoinSuccess = (room) => {
    try {
      const stored = localStorage.getItem('recently_joined_rooms');
      const recent = stored ? JSON.parse(stored) : [];
      const filtered = recent.filter((r) => r.id !== room.id);

      const newRecentItem = {
        id: room.id,
        name: room.name,
        subject: room.subject,
        lastJoined: 'Just now',
      };
      filtered.unshift(newRecentItem);
      const capped = filtered.slice(0, 4);

      localStorage.setItem('recently_joined_rooms', JSON.stringify(capped));
      setRecentlyJoinedRooms(
        [...capped, ...recentlyJoined]
          .filter((v, i, a) => a.findIndex((t) => t.id === v.id) === i)
          .slice(0, 4)
      );
    } catch (e) {
      console.error('Failed to update recently joined:', e);
    }
  };

  // Reset pagination to page 1 when search query, tabs, or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeTab, filters]);

  // Compute live real-time statistics
  const stats = useMemo(() => {
    const liveCount = rooms.filter((r) => r.isLive).length;
    const startingCount = rooms.filter((r) => !r.isLive).length;
    const totalCount = rooms.length;
    const totalMembers = rooms.reduce((acc, r) => acc + (r.currentMembers || 1), 0);

    return {
      liveRooms: liveCount + 120, // Add base catalog offset
      studentsOnline: totalMembers + 1480, // Add base catalog offset
      startingSoon: startingCount + 40,
      todaysSessions: totalCount + 880,
    };
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    let result = rooms;

    // 1. Search Query
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (room) =>
          room.name.toLowerCase().includes(q) ||
          room.subject.toLowerCase().includes(q) ||
          room.host.name.toLowerCase().includes(q)
      );
    }

    // 2. Tabs
    if (activeTab === 'Live') result = result.filter((r) => r.isLive);
    if (activeTab === 'Upcoming') result = result.filter((r) => !r.isLive);
    if (activeTab === 'Private') result = result.filter((r) => r.isPrivate);
    if (activeTab === 'My Rooms') {
      result = result.filter(
        (r) => r.host.name === 'You (Host)' || r.host.name === 'Alex K.'
      );
    }

    // 3. Dropdown Filters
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

  // Compute total pages and paginated rooms
  const totalPages = Math.ceil(filteredRooms.length / ROOMS_PER_PAGE);
  const paginatedRooms = useMemo(() => {
    const startIndex = (currentPage - 1) * ROOMS_PER_PAGE;
    return filteredRooms.slice(startIndex, startIndex + ROOMS_PER_PAGE);
  }, [filteredRooms, currentPage]);

  const handleJoinByCodeSubmit = () => {
    const cleanedCode = inputCode.trim().toUpperCase();
    if (!cleanedCode) {
      setJoinError('Please enter a room code.');
      return;
    }

    if (selectedPrivateRoom) {
      // Direct validation for the selected private room
      const roomCode = selectedPrivateRoom.roomCode || selectedPrivateRoom.room_code || '';
      if (roomCode && roomCode.toUpperCase() === cleanedCode) {
        setJoinSuccess(`Code verified! Entering "${selectedPrivateRoom.name}"...`);
        handleJoinSuccess(selectedPrivateRoom);
        setTimeout(() => {
          setIsJoinModalOpen(false);
          setInputCode('');
          window.open(`/study-rooms/${selectedPrivateRoom.id}`, '_blank');
        }, 400);
      } else {
        setJoinError('Incorrect room code. Please try again.');
      }
    } else {
      // General search across all rooms by code or id
      const targetRoom = rooms.find(
        (r) =>
          ((r.roomCode || r.room_code) && (r.roomCode || r.room_code).toUpperCase() === cleanedCode) ||
          r.id.toUpperCase() === cleanedCode
      );

      if (targetRoom) {
        setJoinSuccess(`Found "${targetRoom.name}" — entering...`);
        handleJoinSuccess(targetRoom);
        setTimeout(() => {
          setIsJoinModalOpen(false);
          setInputCode('');
          window.open(`/study-rooms/${targetRoom.id}`, '_blank');
        }, 400);
      } else {
        setJoinError('No room found with this code. Please check and try again.');
      }
    }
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
        studentsOnline={stats.studentsOnline}
        startingSoon={stats.startingSoon}
        todaysSessions={stats.todaysSessions}
      />

      {/* Main 70/30 Layout */}
      <div className="flex flex-col xl:flex-row gap-8 items-start">

        {/* LEFT COLUMN: Room Discovery (70%) */}
        <div className="flex-1 w-full min-w-0">
          <RoomTabs activeTab={activeTab} setActiveTab={setActiveTab} />
          <RoomFilters filters={filters} setFilters={setFilters} />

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
                    onJoinSuccess={handleJoinSuccess}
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
                placeholder={selectedPrivateRoom ? 'Enter code' : 'e.g. CHEM202, PYTH404'}
                maxLength={10}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJoinByCodeSubmit();
                }}
              />
              {joinError && (
                <p className="text-xs text-red-500 font-semibold">{joinError}</p>
              )}
              {joinSuccess && (
                <p className="text-xs text-green-500 font-semibold">{joinSuccess}</p>
              )}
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
