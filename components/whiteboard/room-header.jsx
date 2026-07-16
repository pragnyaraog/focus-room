"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Timer, Zap, LogOut, MessageSquare, Sparkles, Users, Check, Copy } from "lucide-react"

function PomodoroTimer() {
  const CYCLES = [
    { label: "Focus", duration: 25 * 60, color: "#FF8E72" },
    { label: "Break", duration: 5 * 60, color: "#10B981" },
  ]
  const [cycleIdx, setCycleIdx] = useState(0)
  const [seconds, setSeconds] = useState(CYCLES[0].duration)
  const [running, setRunning] = useState(true)

  useEffect(() => {
    if (!running) return
    const interval = setInterval(() => {
      setSeconds(s => {
        if (s <= 1) {
          const next = (cycleIdx + 1) % CYCLES.length
          setCycleIdx(next)
          return CYCLES[next].duration
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [running, cycleIdx])

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0")
  const ss = String(seconds % 60).padStart(2, "0")
  const cycle = CYCLES[cycleIdx]

  const pct = ((CYCLES[cycleIdx].duration - seconds) / CYCLES[cycleIdx].duration) * 100

  return (
    <button
      onClick={() => setRunning(r => !r)}
      title={running ? "Pause timer" : "Start timer"}
      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 transition-colors group"
    >
      <div className="relative w-5 h-5">
        <svg className="w-5 h-5 -rotate-90" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2" />
          <circle
            cx="10" cy="10" r="8" fill="none"
            stroke={cycle.color} strokeWidth="2"
            strokeDasharray={`${2 * Math.PI * 8}`}
            strokeDashoffset={`${2 * Math.PI * 8 * (1 - pct / 100)}`}
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <Timer className="absolute inset-0 m-auto w-2.5 h-2.5" style={{ color: cycle.color }} />
      </div>
      <span className="font-mono text-sm font-bold text-white">{mm}:{ss}</span>
      <span
        className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
        style={{ color: cycle.color, backgroundColor: cycle.color + "20" }}
      >
        {cycle.label}
      </span>
    </button>
  )
}

function InviteModal({ roomCode, onClose }) {
  const [copied, setCopied] = useState(false)
  const link = typeof window !== "undefined" ? window.location.href : ""

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-[#141720] border border-white/10 rounded-2xl p-6 w-[360px] shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-white font-bold text-lg mb-1">Invite to room</h2>
        <p className="text-white/50 text-sm mb-5">Share this link to let others join your study room.</p>

        <div className="flex gap-2 mb-4">
          <div className="flex-1 bg-black/40 border border-white/8 rounded-xl px-3 py-2.5 text-xs text-white/60 font-mono truncate">
            {link}
          </div>
          <button
            onClick={copy}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              copied ? "bg-green-500/20 text-green-400 border border-green-500/30" : "bg-[#FF8E72] text-black hover:bg-[#FF7A5C]"
            }`}
          >
            {copied ? <><Check className="w-3.5 h-3.5" /> Copied!</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
          </button>
        </div>

        <div className="flex items-center gap-2 text-sm text-white/50">
          <span>Room code:</span>
          <span className="font-mono text-[#8B5CF6] bg-[#8B5CF6]/10 border border-[#8B5CF6]/20 px-2 py-0.5 rounded-lg font-semibold">
            {roomCode}
          </span>
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl border border-white/10 text-white/60 hover:text-white hover:bg-white/5 text-sm transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  )
}

function LeaveModal({ onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onCancel}>
      <div
        className="bg-[#141720] border border-white/10 rounded-2xl p-6 w-[340px] shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-white font-bold text-lg mb-1">Leave this room?</h2>
        <p className="text-white/50 text-sm mb-6">Your notes and drawings will be saved. You can rejoin anytime.</p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-white/10 text-white/60 hover:text-white hover:bg-white/5 text-sm transition-colors"
          >
            Stay
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition-colors"
          >
            Leave room
          </button>
        </div>
      </div>
    </div>
  )
}

export default function RoomHeader({
  roomName, subject, level, roomCode,
  onToggleChat, onToggleAI, onToggleParticipants,
  showChat, showAI, showParticipants,
}) {
  const router = useRouter()
  const [showInvite, setShowInvite] = useState(false)
  const [showLeave, setShowLeave] = useState(false)

  const handleLeave = () => {
    router.push("/dashboard")
  }

  return (
    <>
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/8 bg-[#0D0F14] shrink-0 gap-3">
        {/* Room info */}
        <div className="flex flex-col min-w-0 shrink-0">
          <span className="text-white font-semibold text-[14px] leading-tight truncate">{roomName}</span>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[10px] text-white/40 whitespace-nowrap">{subject} · {level}</span>
            <span className="text-[10px] font-mono text-[#8B5CF6] bg-[#8B5CF6]/10 border border-[#8B5CF6]/20 px-1.5 py-0.5 rounded">
              {roomCode}
            </span>
          </div>
        </div>

        {/* Pomodoro */}
        <PomodoroTimer />

        {/* Panel toggles */}
        <div className="flex items-center gap-1">
          <button
            onClick={onToggleParticipants}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
              showParticipants ? "bg-[#8B5CF6]/20 text-[#A5B4FC]" : "text-white/40 hover:text-white hover:bg-white/8"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">People</span>
          </button>
          <button
            onClick={onToggleChat}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
              showChat ? "bg-[#FF8E72]/20 text-[#FF8E72]" : "text-white/40 hover:text-white hover:bg-white/8"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chat</span>
          </button>
          <button
            onClick={onToggleAI}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
              showAI ? "bg-[#10B981]/20 text-[#10B981]" : "text-white/40 hover:text-white hover:bg-white/8"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI</span>
          </button>

          <div className="w-px h-4 bg-white/10 mx-1" />

          {/* Invite */}
          <button
            onClick={() => setShowInvite(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-white transition-colors"
          >
            <Zap className="w-3.5 h-3.5 text-[#FF8E72]" />
            Invite
          </button>

          {/* Leave */}
          <button
            onClick={() => setShowLeave(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-xs text-white font-medium transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Leave
          </button>
        </div>
      </div>

      {/* Modals */}
      {showInvite && <InviteModal roomCode={roomCode} onClose={() => setShowInvite(false)} />}
      {showLeave && <LeaveModal onConfirm={handleLeave} onCancel={() => setShowLeave(false)} />}
    </>
  )
}
