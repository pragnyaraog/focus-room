'use client';
import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, Clock, Users, Shield, 
  Settings, Copy, CheckCircle2 
} from 'lucide-react';
import { roomInfo } from './data/participants';
import Link from 'next/link';

export default function RoomHeader() {
  const [copied, setCopied] = useState(false);
  const [elapsed, setElapsed] = useState('');

  // Dummy timer
  useEffect(() => {
    const updateTimer = () => {
      const diff = Date.now() - roomInfo.startedAt;
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setElapsed(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
    };
    updateTimer();
    const int = setInterval(updateTimer, 1000);
    return () => clearInterval(int);
  }, []);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomInfo.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="absolute top-0 inset-x-0 h-16 flex items-center justify-between px-4 lg:px-6 bg-gradient-to-b from-[#0D0F12]/80 to-transparent z-40 pointer-events-none">
      
      {/* Left: Back button & Info */}
      <div className="flex items-center gap-4 pointer-events-auto">
        <Link 
          href="/study-rooms"
          className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#1D1D22]/80 border border-[#2A2D33] text-[#FDFDFD] hover:bg-[#2A2D33] transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        
        <div>
          <h1 className="text-[15px] font-bold text-[#FDFDFD] flex items-center gap-2">
            {roomInfo.name}
            {roomInfo.isRecording && (
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#EF4444]/10 text-[#EF4444] text-[10px] font-bold uppercase tracking-wide border border-[#EF4444]/20">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-pulse" />
                Rec
              </span>
            )}
          </h1>
          <p className="text-[11px] text-[#9E9B9A] mt-0.5 flex items-center gap-2">
            <span className="flex items-center gap-1">
              <Shield className="w-3 h-3 text-[#B36357]" /> End-to-end encrypted
            </span>
            <span>·</span>
            <span>{roomInfo.subject}</span>
          </p>
        </div>
      </div>

      {/* Right: Meta Info & Actions */}
      <div className="flex items-center gap-3 pointer-events-auto">
        
        <button 
          onClick={handleCopyCode}
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1D1D22]/80 border border-[#2A2D33] text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-[#2A2D33] transition-colors"
        >
          <span className="text-[11px] font-mono font-medium">{roomInfo.code}</span>
          {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
        </button>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1D1D22]/80 border border-[#2A2D33] text-[#FDFDFD]">
          <Users className="w-3.5 h-3.5 text-[#9E9B9A]" />
          <span className="text-[11px] font-semibold">9</span>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1D1D22]/80 border border-[#2A2D33] text-[#FDFDFD]">
          <Clock className="w-3.5 h-3.5 text-[#9E9B9A]" />
          <span className="text-[11px] font-mono font-medium tracking-wide">{elapsed}</span>
        </div>

        <button className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#1D1D22]/80 border border-[#2A2D33] text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-[#2A2D33] transition-colors">
          <Settings className="w-4 h-4" />
        </button>

      </div>

    </div>
  );
}
