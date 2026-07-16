'use client';

import React from 'react';
import { Shield, Pin, Wifi, WifiOff, Hand } from 'lucide-react';

/**
 * Connection quality indicator — 3 bars
 */
function ConnectionBars({ quality }) {
  const bars = quality === 'excellent' ? 3 : quality === 'good' ? 2 : 1;
  const color = quality === 'excellent'
    ? 'bg-[#22C55E]'
    : quality === 'good'
      ? 'bg-[#FBBF24]'
      : 'bg-[#EF4444]';

  return (
    <div className="flex items-end gap-[2px] h-3">
      {[1, 2, 3].map(i => (
        <div
          key={i}
          className={`w-[3px] rounded-full transition-colors ${i <= bars ? color : 'bg-[#2A2D33]'}`}
          style={{ height: `${4 + i * 3}px` }}
        />
      ))}
    </div>
  );
}

/**
 * Speaking ring animation
 */
function SpeakingRing() {
  return (
    <div className="absolute inset-0 rounded-xl border-2 border-[#22C55E] animate-pulse pointer-events-none z-10" />
  );
}

/**
 * VideoTile — a single participant's video feed / camera-off placeholder
 */
export default function VideoTile({ participant, isSpotlight = false }) {
  const {
    name, initials, avatar,
    isMuted, isCameraOn, isSpeaking,
    isHost, isPinned, isHandRaised,
    connectionQuality, isLocal
  } = participant;

  return (
    <div
      className={`
        relative overflow-hidden rounded-xl bg-[#1D1D22] border transition-all duration-200
        ${isSpeaking ? 'border-[#22C55E]/60' : 'border-[#2A2D33]'}
        ${isSpotlight ? 'col-span-full row-span-full' : ''}
        group
      `}
      style={{ aspectRatio: isSpotlight ? 'auto' : '16/10' }}
    >
      {/* Speaking ring */}
      {isSpeaking && <SpeakingRing />}

      {/* Video feed or camera-off placeholder */}
      {isCameraOn ? (
        <img
          src={avatar}
          alt={name}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1D1D22]">
          <div className={`
            flex items-center justify-center rounded-full bg-[#2A2D33] text-[#9E9B9A] font-semibold select-none
            ${isSpotlight ? 'w-24 h-24 text-3xl' : 'w-16 h-16 text-xl'}
          `}>
            {initials}
          </div>
        </div>
      )}

      {/* Gradient overlay for readability */}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 to-transparent pointer-events-none" />

      {/* Top-left badges: Host + Pinned */}
      <div className="absolute top-2 left-2 flex items-center gap-1.5 z-20">
        {isHost && (
          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#B36357]/90 text-white text-[9px] font-bold uppercase tracking-wide">
            <Shield className="w-2.5 h-2.5" />
            Host
          </span>
        )}
        {isPinned && (
          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2A2D33]/90 text-[#FDFDFD] text-[9px] font-semibold">
            <Pin className="w-2.5 h-2.5" />
          </span>
        )}
      </div>

      {/* Top-right: Connection quality + Hand raised */}
      <div className="absolute top-2 right-2 flex items-center gap-1.5 z-20">
        {isHandRaised && (
          <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#FBBF24]/90 animate-bounce">
            <Hand className="w-3 h-3 text-black" />
          </span>
        )}
        <span className="flex items-center px-1.5 py-1 rounded bg-black/50 backdrop-blur-sm">
          <ConnectionBars quality={connectionQuality} />
        </span>
      </div>

      {/* Bottom bar: Name + Mic status */}
      <div className="absolute bottom-0 inset-x-0 flex items-center justify-between px-3 py-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-white truncate">
            {name}
            {isLocal && <span className="text-[#9E9B9A] ml-1">(You)</span>}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Mic indicator */}
          <span className={`
            flex items-center justify-center w-6 h-6 rounded-full
            ${isMuted ? 'bg-[#EF4444]/80' : isSpeaking ? 'bg-[#22C55E]/80' : 'bg-black/40'}
          `}>
            {isMuted ? (
              <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="1" y1="1" x2="23" y2="23" />
                <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
                <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2c0 .87-.16 1.71-.46 2.49" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            ) : (
              <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            )}
          </span>

          {/* Camera indicator */}
          {!isCameraOn && (
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#EF4444]/80">
              <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="1" y1="1" x2="23" y2="23" />
                <path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56" />
              </svg>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
