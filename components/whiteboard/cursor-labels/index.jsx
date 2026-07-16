"use client"

// Cursor labels overlay — shows other users' live cursors with name tags
// In a real app these positions come from Supabase Realtime presence
import React from "react"

const MOCK_CURSORS = [
  { id: "AK", name: "Arjun K.", color: "#8B5CF6", x: "35%", y: "42%" },
  { id: "MP", name: "Meera P.", color: "#10B981", x: "62%", y: "28%" },
]

export default function CursorLabels({ visible = true }) {
  if (!visible) return null
  return (
    <div className="absolute inset-0 pointer-events-none z-30">
      {MOCK_CURSORS.map(c => (
        <div
          key={c.id}
          className="absolute"
          style={{ left: c.x, top: c.y }}
        >
          {/* Cursor SVG */}
          <svg width="16" height="20" viewBox="0 0 16 20" className="drop-shadow-lg">
            <path
              d="M0 0 L0 14 L4 11 L7 18 L9 17 L6 10 L11 10 Z"
              fill={c.color}
              stroke="white"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
          {/* Name badge */}
          <span
            className="absolute top-4 left-3 text-[10px] font-semibold px-1.5 py-0.5 rounded-md whitespace-nowrap shadow-lg"
            style={{ backgroundColor: c.color, color: "white" }}
          >
            {c.name}
          </span>
        </div>
      ))}
    </div>
  )
}
