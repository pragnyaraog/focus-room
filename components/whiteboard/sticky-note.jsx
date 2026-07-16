"use client"

import React, { useState, useRef } from "react"
import { X, GripVertical, Trash2 } from "lucide-react"

const NOTE_COLORS = ["#FBBF24", "#10B981", "#8B5CF6", "#FF8E72", "#EF4444", "#06B6D4"]

export default function StickyNote({ id, x, y, color, text, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(!text)
  const [localText, setLocalText] = useState(text)
  const [pos, setPos] = useState({ x, y })
  const dragging = useRef(false)
  const dragStart = useRef(null)

  const onMouseDown = (e) => {
    dragging.current = true
    dragStart.current = { mx: e.clientX, my: e.clientY, ox: pos.x, oy: pos.y }
    const onMove = (mv) => {
      if (!dragging.current) return
      setPos({
        x: dragStart.current.ox + mv.clientX - dragStart.current.mx,
        y: dragStart.current.oy + mv.clientY - dragStart.current.my,
      })
    }
    const onUp = () => {
      dragging.current = false
      onUpdate({ x: pos.x, y: pos.y })
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
  }

  const commitEdit = () => {
    setEditing(false)
    onUpdate({ text: localText })
  }

  return (
    <div
      className="absolute z-20 w-[160px] min-h-[120px] rounded-xl shadow-2xl flex flex-col overflow-hidden border border-black/20"
      style={{
        left: pos.x,
        top: pos.y,
        backgroundColor: color,
        boxShadow: `0 4px 24px ${color}55`,
      }}
    >
      {/* Drag handle bar */}
      <div
        onMouseDown={onMouseDown}
        className="flex items-center justify-between px-2 py-1 cursor-grab active:cursor-grabbing bg-black/10"
      >
        <GripVertical className="w-3 h-3 text-black/40" />
        <div className="flex gap-1">
          {NOTE_COLORS.map(c => (
            <button
              key={c}
              onClick={() => onUpdate({ color: c })}
              className="w-2.5 h-2.5 rounded-full border border-black/20"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <button onClick={onDelete} className="text-black/40 hover:text-black/80 transition-colors">
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 p-2" onDoubleClick={() => setEditing(true)}>
        {editing ? (
          <textarea
            autoFocus
            value={localText}
            onChange={e => setLocalText(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={e => { if (e.key === "Escape") commitEdit() }}
            className="w-full h-full min-h-[80px] resize-none bg-transparent text-black/80 text-xs font-medium outline-none placeholder:text-black/40 leading-relaxed"
            placeholder="Type a note…"
          />
        ) : (
          <p className="text-xs font-medium text-black/80 leading-relaxed whitespace-pre-wrap break-words">
            {localText || <span className="text-black/40 italic">Double-click to edit</span>}
          </p>
        )}
      </div>
    </div>
  )
}
