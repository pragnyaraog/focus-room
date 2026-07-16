import React from 'react';

const tabs = ['All Rooms', 'Live', 'Upcoming', 'Private', 'My Rooms'];

export default function RoomTabs({ activeTab, setActiveTab }) {
  return (
    <div className="flex space-x-1 border-b border-[#2A2D33] mb-6">
      {tabs.map((tab) => (
        <button
          key={tab}
          onClick={() => setActiveTab(tab)}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === tab
              ? 'border-accent text-accent'
              : 'border-transparent text-ink-muted hover:text-ink hover:border-[#3A3D43]'
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
