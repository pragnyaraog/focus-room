'use client';

import React, { useState, useMemo } from 'react';
import RoomStats from '../../../components/study-rooms/RoomStats';
import SearchBar from '../../../components/study-rooms/SearchBar';
import RoomTabs from '../../../components/study-rooms/RoomTabs';
import RoomFilters from '../../../components/study-rooms/RoomFilters';
import RoomCard from '../../../components/study-rooms/RoomCard';

import SidebarWidgets from '../../../components/study-rooms/SidebarWidgets';
import { dummyRooms } from '../../../components/study-rooms/data/study-rooms-data';

export default function StudyRoomsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('All Rooms');
  const [filters, setFilters] = useState({});

  // Filter logic
  const filteredRooms = useMemo(() => {
    let result = dummyRooms;

    // 1. Search Query
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(room => 
        room.name.toLowerCase().includes(q) || 
        room.subject.toLowerCase().includes(q) ||
        room.host.name.toLowerCase().includes(q)
      );
    }

    // 2. Tabs
    if (activeTab === 'Live') result = result.filter(r => r.isLive);
    if (activeTab === 'Upcoming') result = result.filter(r => !r.isLive);
    // (Ignoring 'Private' and 'My Rooms' for this dummy demo, or returning empty)
    if (activeTab === 'Private' || activeTab === 'My Rooms') result = []; 

    // 3. Dropdown Filters
    if (filters.subject && filters.subject !== 'All Subjects') {
      result = result.filter(r => r.subject === filters.subject);
    }
    if (filters.difficulty && filters.difficulty !== 'Any Difficulty') {
      result = result.filter(r => r.difficulty === filters.difficulty);
    }
    if (filters.language && filters.language !== 'Any Language') {
      result = result.filter(r => r.language === filters.language);
    }

    return result;
  }, [searchQuery, activeTab, filters]);

  return (
    <div className="max-w-workspace mx-auto p-4 lg:p-8 space-y-8 pb-20">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-ink">Study Rooms</h1>
          <p className="text-sm text-ink-muted mt-1">Discover, join, or host collaborative study sessions.</p>
        </div>
        <div className="flex items-center gap-3">
          <SearchBar value={searchQuery} onChange={setSearchQuery} />
          <button className="hidden md:block px-4 py-2 bg-[#2A2D33] hover:bg-[#3A3D43] text-ink text-sm font-medium rounded-lg transition-colors">
            Join by Code
          </button>
          <button className="hidden md:block px-4 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-colors shadow-lg shadow-accent/20">
            Create Room
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <RoomStats />

      {/* Main 70/30 Layout */}
      <div className="flex flex-col xl:flex-row gap-8 items-start">
        
        {/* LEFT COLUMN: Room Discovery (70%) */}
        <div className="flex-1 w-full min-w-0">
          
          <RoomTabs activeTab={activeTab} setActiveTab={setActiveTab} />
          <RoomFilters filters={filters} setFilters={setFilters} />

          {filteredRooms.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredRooms.map(room => (
                <RoomCard key={room.id} room={room} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-12 border border-[#2A2D33] border-dashed rounded-xl bg-surface/50">
              <p className="text-ink-secondary text-sm">No rooms found matching your criteria.</p>
              <button 
                onClick={() => { setSearchQuery(''); setFilters({}); setActiveTab('All Rooms'); }}
                className="mt-4 text-accent hover:text-accent-hover text-sm font-medium transition-colors"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Widgets (30%) */}
        <div className="w-full xl:w-[320px] shrink-0 space-y-6">
          <SidebarWidgets />
        </div>

      </div>

    </div>
  );
}
