"use client"

import React, { useState } from "react"
import { Plus, Mic, MicOff, Volume2, VolumeX, Radio } from "lucide-react"

const PARTICIPANTS = [
  { id: "RS", name: "Ritika S.", role: "Host", status: "online", color: "#FF8E72", isYou: true, muted: false, presenting: true },
  { id: "AK", name: "Arjun K.", role: "Participant", status: "online", color: "#8B5CF6", isYou: false, muted: false, presenting: false },
  { id: "MP", name: "Meera P.", role: "Participant", status: "online", color: "#10B981", isYou: false, muted: true, presenting: false },
  { id: "SD", name: "Sahil D.", role: "Participant", status: "away", color: "#6B7280", isYou: false, muted: false, presenting: false },
]

const statusColor = { online: "#10B981", away: "#FBBF24", offline: "#6B7280" }

function SimulatedCursor({ name, color, x, y }) {
  return (
    <div className="absolute pointer-events-none z-50" style={{ left: x, top: y }}>
      <svg width="16" height="16" viewBox="0 0 16 16">
        <path d="M0 0 L0 12 L3.5 9 L6 14 L8 13 L5.5 8 L10 8 Z" fill={color} stroke="white" strokeWidth="1" />
      </svg>
      <span className="text-[9px] font-medium px-1.5 py-0.5 rounded whitespace-nowrap ml-2 -mt-1 block" style={{ backgroundColor: color, color: "black" }}>
        {name}
      </span>
    </div>
  )
}

export default function ParticipantsPanel() {
  const [followPresenter, setFollowPresenter] = useState(false)
  const [showCursors] = useState(true)

  return (
    <div className="w-[200px] shrink-0 rounded-xl bg-[#141720] border border-white/6 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/6 shrink-0">
        <span className="text-sm font-semibold text-white">In this room</span>
        <span className="text-xs font-mono text-text-body/50 bg-white/5 px-2 py-0.5 rounded-full">
          {PARTICIPANTS.length}
        </span>
      </div>

      {/* Follow presenter toggle */}
      <div className="px-3 py-2 border-b border-white/6 shrink-0">
        <button
          onClick={() => setFollowPresenter(v => !v)}
          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors ${
            followPresenter ? "bg-[#FF8E72]/20 text-[#FF8E72]" : "bg-white/4 text-text-body/50 hover:text-white hover:bg-white/8"
          }`}
        >
          <Radio className="w-3 h-3" />
          {followPresenter ? "Following presenter" : "Follow presenter"}
        </button>
      </div>

      {/* Participant list */}
      <div className="flex flex-col gap-0.5 p-2 flex-1 overflow-y-auto">
        {PARTICIPANTS.map((p) => (
          <div key={p.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/4 transition-colors group">
            {/* Avatar */}
            <div className="relative shrink-0">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold"
                style={{ backgroundColor: p.color + "20", border: `1.5px solid ${p.color}50`, color: p.color }}
              >
                {p.id}
              </div>
              <span
                className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border-2 border-[#141720]"
                style={{ backgroundColor: statusColor[p.status] }}
              />
            </div>

            {/* Name + role */}
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-medium text-white truncate">{p.name}</span>
                {p.isYou && <span className="text-[8px] text-text-body/35">you</span>}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[9px] text-text-body/40 capitalize">{p.status === "away" ? "away" : p.role}</span>
                {p.presenting && (
                  <span className="text-[8px] bg-[#FF8E72]/20 text-[#FF8E72] px-1 rounded">live</span>
                )}
              </div>
            </div>

            {/* Mute icon */}
            {p.muted && <VolumeX className="w-3 h-3 text-text-body/30 shrink-0" />}
          </div>
        ))}
      </div>

      {/* Invite */}
      <div className="border-t border-white/6 p-2 shrink-0">
        <button className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-text-body/40 hover:text-white hover:bg-white/5 transition-all text-xs">
          <Plus className="w-3 h-3" />
          Invite someone
        </button>
      </div>
    </div>
  )
}
