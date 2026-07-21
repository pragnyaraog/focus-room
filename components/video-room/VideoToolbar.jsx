'use client';
import React, { useState } from 'react';
import { 
  Mic, MicOff, Video, VideoOff, MonitorUp, 
  PenSquare, Users, MessageSquare, Hand, PhoneOff 
} from 'lucide-react';

export default function VideoToolbar() {
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-2 md:gap-3 px-4 py-3 bg-[#1D1D22]/90 backdrop-blur-xl border border-[#2A2D33] rounded-2xl shadow-2xl">
        
        {/* Audio / Video Controls */}
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setIsMuted(!isMuted)}
            className={`flex items-center justify-center w-12 h-12 rounded-xl transition-all duration-200 ${
              isMuted 
                ? 'bg-[#EF4444]/20 text-[#EF4444] hover:bg-[#EF4444]/30' 
                : 'bg-[#2A2D33]/50 text-[#FDFDFD] hover:bg-[#2A2D33]'
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          
          <button 
            onClick={() => setIsCameraOn(!isCameraOn)}
            className={`flex items-center justify-center w-12 h-12 rounded-xl transition-all duration-200 ${
              !isCameraOn 
                ? 'bg-[#EF4444]/20 text-[#EF4444] hover:bg-[#EF4444]/30' 
                : 'bg-[#2A2D33]/50 text-[#FDFDFD] hover:bg-[#2A2D33]'
            }`}
          >
            {!isCameraOn ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
          </button>
        </div>

        <div className="w-px h-8 bg-[#2A2D33]" />

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setIsScreenSharing(!isScreenSharing)}
            className={`hidden md:flex items-center justify-center w-12 h-12 rounded-xl transition-all duration-200 ${
              isScreenSharing 
                ? 'bg-[#22C55E]/20 text-[#22C55E] hover:bg-[#22C55E]/30' 
                : 'bg-[#2A2D33]/50 text-[#FDFDFD] hover:bg-[#2A2D33]'
            }`}
          >
            <MonitorUp className="w-5 h-5" />
          </button>
          
          <button 
            onClick={() => setIsHandRaised(!isHandRaised)}
            className={`flex items-center justify-center w-12 h-12 rounded-xl transition-all duration-200 ${
              isHandRaised 
                ? 'bg-[#FBBF24]/20 text-[#FBBF24] hover:bg-[#FBBF24]/30' 
                : 'bg-[#2A2D33]/50 text-[#FDFDFD] hover:bg-[#2A2D33]'
            }`}
          >
            <Hand className="w-5 h-5" />
          </button>

          <button className="hidden sm:flex items-center justify-center w-12 h-12 rounded-xl bg-[#2A2D33]/50 text-[#FDFDFD] hover:bg-[#2A2D33] transition-all duration-200">
            <PenSquare className="w-5 h-5" />
          </button>
        </div>

        <div className="w-px h-8 bg-[#2A2D33]" />

        {/* Panel Toggles */}
        <div className="flex items-center gap-2">
          <button className="flex items-center justify-center w-12 h-12 rounded-xl bg-[#2A2D33]/50 text-[#FDFDFD] hover:bg-[#2A2D33] transition-all duration-200 relative">
            <Users className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-[#B36357] rounded-full" />
          </button>
          
          <button className="flex items-center justify-center w-12 h-12 rounded-xl bg-[#2A2D33]/50 text-[#FDFDFD] hover:bg-[#2A2D33] transition-all duration-200 relative">
            <MessageSquare className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[20px] h-[20px] px-1 bg-[#B36357] text-[#0D0F12] text-[10px] font-bold rounded-full">
              3
            </span>
          </button>
        </div>

        <div className="w-px h-8 bg-[#2A2D33]" />

        {/* Leave Room */}
        <button className="flex items-center justify-center px-6 h-12 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white font-semibold transition-all duration-200 gap-2 shadow-lg shadow-[#EF4444]/20">
          <PhoneOff className="w-5 h-5" />
          <span className="hidden sm:inline">Leave</span>
        </button>

      </div>
    </div>
  );
}
