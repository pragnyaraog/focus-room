'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, MessageSquare, PanelRight, Settings, Share2, Users, Play, X, Star } from 'lucide-react';
import RoomHeader from '@/components/room/RoomHeader';
import RoomControlBar from '@/components/room/RoomControlBar';
import InviteModal from '@/components/room/InviteModal';
import LeaveRoomConfirm from '@/components/room/LeaveRoomConfirm';
import VideoStrip from '@/components/video/VideoStrip';
import ChatPanel from '@/components/chat/ChatPanel';

// New collaborative workspace components
import ParticipantsPanel from '@/components/room/ParticipantsPanel';
import Whiteboard from '@/components/room/Whiteboard';
import AiAssistantPanel from '@/components/room/AiAssistantPanel';

export default function SessionPage({ params }) {
  const router = useRouter();
  const roomId = params?.roomId;
  const [inviteOpen, setInviteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState('chat'); // chat, ai
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [showWhiteboard, setShowWhiteboard] = useState(true);

  const handleLeave = () => {
    router.push('/dashboard');
  };

  return (
    <div className="h-screen flex flex-col bg-[#0B0F19] overflow-hidden blueprint-grid-major text-[#F8FAFC]">

      {/* ── 1. Header (Top Navigation) ── */}
      <RoomHeader
        onInvite={() => setInviteOpen(true)}
        onLeave={() => setLeaveOpen(true)}
      />

      {/* ── 2. Immersive Sidebar + Center Grid + Right Rail ── */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* LEFT: Participants Panel */}
        <ParticipantsPanel />

        {/* CENTER: Video Grid + Whiteboard */}
        <div className="flex-1 flex flex-col overflow-hidden px-4 pb-24 pt-3 gap-3">
          
          {/* Top of Center: Video Strip */}
          <VideoStrip />

          {/* Bottom of Center: Shared Whiteboard (fills remaining height) */}
          <div className="flex-1 min-h-0 flex flex-col">
            {showWhiteboard ? (
              <Whiteboard />
            ) : (
              <div className="flex-1 flex items-center justify-center border border-white/[0.06] rounded-xl bg-[#121826]/30">
                <div className="text-center space-y-2 select-none">
                  <Play className="w-8 h-8 text-[#94A3B8] mx-auto opacity-40 cursor-pointer" onClick={() => setShowWhiteboard(true)} />
                  <p className="text-xs font-semibold text-[#94A3B8]">Whiteboard is hidden</p>
                  <p className="text-[10px] text-[#64748B]">Click play button or control bar toggle to open</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT RAIL: Tabbed Chat & AI Assistant */}
        {!rightPanelCollapsed && (
          <div className="w-[320px] shrink-0 h-full bg-[#121826] border-l border-white/[0.06] flex flex-col">
            {/* Tabs Header */}
            <div className="px-3 py-2 border-b border-white/[0.04] flex items-center justify-between shrink-0">
              <div className="flex gap-2">
                <button
                  onClick={() => setRightPanelTab('chat')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors
                    ${rightPanelTab === 'chat' ? 'bg-white/[0.04] text-[#D98372]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'}`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat
                </button>
                <button
                  onClick={() => setRightPanelTab('ai')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors
                    ${rightPanelTab === 'ai' ? 'bg-white/[0.04] text-[#D98372]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'}`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Coach
                </button>
              </div>
              
              <button 
                onClick={() => setRightPanelCollapsed(true)}
                className="p-1 rounded-md text-[#64748B] hover:text-[#F8FAFC] hover:bg-white/[0.04]"
                title="Collapse sidebar"
              >
                <PanelRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-hidden">
              {rightPanelTab === 'chat' ? (
                <ChatPanel 
                  roomId={roomId}
                  collapsed={false} 
                  onCollapseToggle={() => setRightPanelCollapsed(true)} 
                  nested={true}
                />
              ) : (
                <AiAssistantPanel />
              )}
            </div>
          </div>
        )}

        {/* Compact Right Sidebar Rail when collapsed */}
        {rightPanelCollapsed && (
          <div className="w-12 shrink-0 h-full bg-[#121826] border-l border-white/[0.06] flex flex-col items-center py-3 gap-4">
            <button
              onClick={() => { setRightPanelCollapsed(false); setRightPanelTab('chat'); }}
              className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]"
              title="Expand Chat"
            >
              <MessageSquare className="w-4 h-4" />
            </button>
            <button
              onClick={() => { setRightPanelCollapsed(false); setRightPanelTab('ai'); }}
              className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04]"
              title="Expand AI Assistant"
            >
              <Sparkles className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* ── 3. Floating Bottom Controls ── */}
      <RoomControlBar
        onLeave={handleLeave}
        onTogglePanel={() => setRightPanelCollapsed(prev => !prev)}
        panelCollapsed={rightPanelCollapsed}
      />

      {/* ── Modals ── */}
      <InviteModal open={inviteOpen} onOpenChange={setInviteOpen} />
      <LeaveRoomConfirm
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        onLeave={handleLeave}
      />
    </div>
  );
}
