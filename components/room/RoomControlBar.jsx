'use client';
import React, { useState } from 'react';
import {
  Mic, MicOff, Video, VideoOff, Monitor, Hand, PanelRight, LogOut
} from 'lucide-react';
import LeaveRoomConfirm from '@/components/room/LeaveRoomConfirm';

function ControlBtn({ icon: Icon, label, active, danger, accentActive, onClick, ...rest }) {
  return (
    <div className="relative group flex items-center justify-center">
      <button
        onClick={onClick}
        className={`
          w-11 h-11 rounded-full flex items-center justify-center transition-all duration-150
          ${danger
            ? 'bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30 hover:border-red-500/50'
            : accentActive && active
            ? 'bg-[#B36357] border border-[#B36357] text-[#0D0F12] hover:bg-[#C96C5E]'
            : active === false
            ? 'bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20'
            : 'bg-[#2A2D33]/60 border border-[#2A2D33] text-[#9E9B9A] hover:bg-[#2A2D33] hover:text-[#FDFDFD] hover:border-[#383b42]'
          }
        `}
        aria-label={label}
        {...rest}
      >
        <Icon className="w-4 h-4" />
      </button>
      {/* Tooltip */}
      <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-[#1D1D22] border border-[#2A2D33] text-[#FDFDFD] text-[10px] font-medium rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 shadow-md z-50">
        {label}
      </span>
    </div>
  );
}

export default function RoomControlBar({ onLeave, onTogglePanel, panelCollapsed }) {
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  return (
    <>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-2 bg-[#1D1D22] border border-[#383b42] rounded-2xl shadow-xl shadow-black/40">
        <ControlBtn
          icon={micOn ? Mic : MicOff}
          label={micOn ? 'Mute mic' : 'Unmute mic'}
          active={micOn}
          onClick={() => setMicOn(v => !v)}
        />
        <ControlBtn
          icon={camOn ? Video : VideoOff}
          label={camOn ? 'Stop camera' : 'Start camera'}
          active={camOn}
          onClick={() => setCamOn(v => !v)}
        />
        <ControlBtn
          icon={Monitor}
          label={sharing ? 'Stop sharing' : 'Share screen'}
          active={sharing}
          onClick={() => setSharing(v => !v)}
        />
        <ControlBtn
          icon={Hand}
          label={handRaised ? 'Lower hand' : 'Raise hand'}
          active={handRaised}
          accentActive
          onClick={() => setHandRaised(v => !v)}
        />

        {/* Divider */}
        <div className="w-px h-6 bg-[#2A2D33] mx-1" />

        <ControlBtn
          icon={PanelRight}
          label={panelCollapsed ? 'Open chat' : 'Collapse chat'}
          active={!panelCollapsed}
          onClick={onTogglePanel}
        />

        {/* Divider */}
        <div className="w-px h-6 bg-[#2A2D33] mx-1" />

        {/* Leave — solid muted-red, the one solid-red element on this screen */}
        <div className="relative group flex items-center justify-center">
          <button
            onClick={() => setLeaveOpen(true)}
            className="w-11 h-11 rounded-full flex items-center justify-center bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30 hover:border-red-500/50 transition-all duration-150"
            aria-label="Leave room"
          >
            <LogOut className="w-4 h-4" />
          </button>
          <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-[#1D1D22] border border-[#2A2D33] text-[#FDFDFD] text-[10px] font-medium rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 shadow-md z-50">
            Leave room
          </span>
        </div>
      </div>

      <LeaveRoomConfirm
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        onLeave={onLeave}
      />
    </>
  );
}
