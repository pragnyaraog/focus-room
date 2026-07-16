"use client"

import React, { useState, useCallback, useRef, useEffect } from "react"
import RoomHeader from "./room-header"
import LeftToolbar from "./toolbar/left-toolbar"
import TopBar from "./toolbar/top-bar"
import WhiteboardCanvas from "./canvas"
import ParticipantsPanel from "./participants-panel"
import ChatPanel from "./chat-panel"
import AIPanel from "./ai-panel"
import StickyNote from "./sticky-note"

const INITIAL_STICKIES = [
  { id: "s1", x: 120, y: 80, color: "#FBBF24", text: "Newton's 2nd Law: F = ma\nApplied to rotation:\nτ = Iα" },
  { id: "s2", x: 340, y: 200, color: "#10B981", text: "MOI of solid disk:\nI = ½MR²" },
]

export default function Whiteboard({
  roomName = "Rotational Mechanics",
  subject = "JEE Physics",
  level = "Intermediate",
  roomCode = "#7F3K-92",
}) {
  // Tool state
  const [activeTool, setActiveTool] = useState("pencil")
  const [activeColor, setActiveColor] = useState("#FFFFFF")
  const [strokeWidth, setStrokeWidth] = useState(3)
  const [opacity, setOpacity] = useState(1)
  const [background, setBackground] = useState("graph") // graph | dot | blank

  // Canvas actions (via ref callbacks)
  const canvasActionsRef = useRef({})

  // Zoom/Pan
  const [zoom, setZoom] = useState(100)

  // Panels
  const [showChat, setShowChat] = useState(false)
  const [showAI, setShowAI] = useState(false)
  const [showParticipants, setShowParticipants] = useState(true)

  // Sticky notes
  const [stickies, setStickies] = useState(INITIAL_STICKIES)

  // Undo/Redo
  const handleUndo = useCallback(() => canvasActionsRef.current.undo?.(), [])
  const handleRedo = useCallback(() => canvasActionsRef.current.redo?.(), [])
  const handleClear = useCallback(() => canvasActionsRef.current.clear?.(), [])
  const handleExportPNG = useCallback(() => canvasActionsRef.current.exportPNG?.(), [])

  // Add sticky note
  const addStickyNote = useCallback(() => {
    const colors = ["#FBBF24", "#10B981", "#8B5CF6", "#FF8E72", "#EF4444", "#06B6D4"]
    setStickies(prev => [...prev, {
      id: `s${Date.now()}`,
      x: 60 + Math.random() * 200,
      y: 60 + Math.random() * 200,
      color: colors[Math.floor(Math.random() * colors.length)],
      text: "",
    }])
  }, [])

  const removeStickyNote = useCallback((id) => {
    setStickies(prev => prev.filter(s => s.id !== id))
  }, [])

  const updateStickyNote = useCallback((id, updates) => {
    setStickies(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s))
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return
      if (e.ctrlKey && e.key === "z") { e.preventDefault(); handleUndo() }
      if (e.ctrlKey && e.shiftKey && e.key === "Z") { e.preventDefault(); handleRedo() }
      if (e.ctrlKey && e.key === "e") { e.preventDefault(); handleExportPNG() }
      if (!e.ctrlKey && !e.altKey) {
        const toolMap = { p: "pencil", e: "eraser", l: "line", r: "rectangle", c: "circle", t: "text", h: "highlighter", n: "sticky" }
        if (toolMap[e.key]) {
          if (e.key === "n") addStickyNote()
          else setActiveTool(toolMap[e.key])
        }
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [handleUndo, handleRedo, handleExportPNG, addStickyNote])

  return (
    <div className="flex flex-col h-screen bg-[#0D0F14] text-white overflow-hidden select-none">
      {/* Top header */}
      <RoomHeader
        roomName={roomName}
        subject={subject}
        level={level}
        roomCode={roomCode}
        onToggleChat={() => setShowChat(v => !v)}
        onToggleAI={() => setShowAI(v => !v)}
        onToggleParticipants={() => setShowParticipants(v => !v)}
        showChat={showChat}
        showAI={showAI}
        showParticipants={showParticipants}
      />

      {/* Main body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left tool sidebar */}
        <LeftToolbar
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          activeColor={activeColor}
          setActiveColor={setActiveColor}
          strokeWidth={strokeWidth}
          setStrokeWidth={setStrokeWidth}
          opacity={opacity}
          setOpacity={setOpacity}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClear}
          onAddSticky={addStickyNote}
        />

        {/* Canvas area */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Top bar: zoom, bg, export */}
          <TopBar
            zoom={zoom}
            setZoom={setZoom}
            background={background}
            setBackground={setBackground}
            onExportPNG={handleExportPNG}
          />

          {/* Canvas container */}
          <div className="relative flex-1 overflow-hidden">
            <WhiteboardCanvas
              ref={canvasActionsRef}
              activeTool={activeTool}
              activeColor={activeColor}
              strokeWidth={strokeWidth}
              opacity={opacity}
              zoom={zoom}
              background={background}
            />

            {/* Sticky notes layer */}
            {stickies.map(note => (
              <StickyNote
                key={note.id}
                {...note}
                onUpdate={(updates) => updateStickyNote(note.id, updates)}
                onDelete={() => removeStickyNote(note.id)}
              />
            ))}
          </div>
        </div>

        {/* Right panels */}
        <div className="flex flex-col gap-2 p-2 overflow-y-auto" style={{ width: (showParticipants || showChat || showAI) ? "auto" : 0 }}>
          {showParticipants && <ParticipantsPanel />}
          {showChat && <ChatPanel onClose={() => setShowChat(false)} />}
          {showAI && <AIPanel onClose={() => setShowAI(false)} canvasRef={canvasActionsRef} />}
        </div>
      </div>
    </div>
  )
}
