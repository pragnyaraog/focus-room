'use client';
import React, { useState } from 'react';
import VideoGrid from '../../../../components/video-room/VideoGrid';
import VideoToolbar from '../../../../components/video-room/VideoToolbar';
import RoomHeader from '../../../../components/video-room/RoomHeader';
import { dummyParticipants } from '../../../../components/video-room/data/participants';

export default function StudyRoomVideoPage() {
  // We can easily test different layouts by changing the slice amount (1 to 9)
  const [participants] = useState(dummyParticipants);

  return (
    // Fixed absolute overlay to cover the dashboard sidebar/navbar for an immersive call experience
    <div className="fixed inset-0 z-[100] bg-[#0D0F12] flex flex-col overflow-hidden text-[#FDFDFD] font-sans antialiased selection:bg-[#B36357]/30">
      
      {/* Background Grid Pattern (Reused from theme) */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(to right, #2A2D33 1px, transparent 1px),
              linear-gradient(to bottom, #2A2D33 1px, transparent 1px)
            `,
            backgroundSize: '32px 32px',
            backgroundPosition: 'center top'
          }}
        />
        <div 
          className="absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse at 50% 0%, rgba(13, 15, 18, 0) 0%, rgba(13, 15, 18, 0.4) 60%, rgba(13, 15, 18, 0.9) 100%)'
          }}
        />
      </div>

      {/* Top Header */}
      <RoomHeader />

      {/* Main Video Area */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-4 lg:p-8 mt-16 mb-24">
        <VideoGrid participants={participants} />
      </main>

      {/* Bottom Floating Toolbar */}
      <VideoToolbar />
      
    </div>
  );
}
