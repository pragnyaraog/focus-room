"use client"

import React, { useState, useRef, useEffect } from "react"
import {
  Pencil, PenLine, Highlighter, Eraser, Minus, Square, Circle,
  Triangle, Type, StickyNote, Hand, Undo2, Redo2, Trash2,
  ChevronRight, Star, Pentagon, Hexagon, ArrowRight, Diamond
} from "lucide-react"
import ColorPicker from "../color-picker"

// ─── Basic tools ─────────────────────────────────────────────────────────────
const BASIC_TOOLS = [
  { id: "hand",        icon: Hand,        label: "Pan",         shortcut: "H" },
  { divider: true },
  { id: "pencil",      icon: Pencil,      label: "Pencil",      shortcut: "P" },
  { id: "pen",         icon: PenLine,     label: "Pen",         shortcut: "E" },
  { id: "highlighter", icon: Highlighter, label: "Highlighter", shortcut: "G" },
  { id: "eraser",      icon: Eraser,      label: "Eraser",      shortcut: "R" },
  { divider: true },
  { id: "text",   icon: Type,       label: "Text",        shortcut: "X" },
  { id: "sticky", icon: StickyNote, label: "Sticky Note", shortcut: "N", action: true },
]

// ─── Shape groups ─────────────────────────────────────────────────────────────
const SHAPE_GROUPS = [
  {
    label: "Lines",
    shapes: [
      { id: "line",     icon: Minus,       label: "Line" },
      { id: "arrow",    icon: ArrowRight,  label: "Arrow" },
    ],
  },
  {
    label: "Basic",
    shapes: [
      { id: "rectangle", icon: Square,   label: "Rectangle" },
      { id: "circle",    icon: Circle,   label: "Circle" },
      { id: "triangle",  icon: Triangle, label: "Triangle" },
      { id: "diamond",   icon: Diamond,  label: "Diamond" },
    ],
  },
  {
    label: "Polygons",
    shapes: [
      { id: "pentagon",  icon: Pentagon,  label: "Pentagon" },
      { id: "hexagon",   icon: Hexagon,   label: "Hexagon" },
      { id: "star",      icon: Star,      label: "Star" },
    ],
  },
]

const ALL_SHAPES = SHAPE_GROUPS.flatMap(g => g.shapes)

// ─── ShapesFlyout ─────────────────────────────────────────────────────────────
function ShapesFlyout({ activeTool, setActiveTool, onClose }) {
  const ref = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose()
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [onClose])

  return (
    <div
      ref={ref}
      className="fixed z-[9998] bg-[#1A1F2E] border border-white/10 rounded-2xl p-4 shadow-2xl w-[220px]"
      style={{ left: 64, top: 200 }}
    >
      <p className="text-[11px] font-semibold text-white/50 uppercase tracking-wider mb-3">Shapes</p>

      {SHAPE_GROUPS.map(group => (
        <div key={group.label} className="mb-4 last:mb-0">
          <p className="text-[10px] text-white/30 mb-2 font-medium">{group.label}</p>
          <div className="grid grid-cols-4 gap-1.5">
            {group.shapes.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                title={label}
                onClick={() => { setActiveTool(id); onClose() }}
                className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center gap-1 border transition-all hover:scale-105 active:scale-95 ${
                  activeTool === id
                    ? "bg-[#FF8E72]/20 border-[#FF8E72] text-[#FF8E72]"
                    : "border-white/8 text-white/50 hover:text-white hover:bg-white/8 hover:border-white/20"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[8px] leading-none">{label}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Main LeftToolbar ─────────────────────────────────────────────────────────
export default function LeftToolbar({
  activeTool, setActiveTool,
  activeColor, setActiveColor,
  strokeWidth, setStrokeWidth,
  opacity, setOpacity,
  onUndo, onRedo, onClear, onAddSticky,
}) {
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showShapes, setShowShapes] = useState(false)

  const isShapeActive = ALL_SHAPES.some(s => s.id === activeTool)
  const activeShape = ALL_SHAPES.find(s => s.id === activeTool)
  const ShapeIcon = activeShape?.icon ?? Square

  return (
    <>
      <div className="flex flex-col items-center gap-1 py-3 px-1.5 bg-[#141720] border-r border-white/6 w-[52px] shrink-0 z-10">

        {/* ── Basic tools ── */}
        {BASIC_TOOLS.map((tool, i) => {
          if (tool.divider) return <div key={i} className="w-7 h-px bg-white/8 my-1" />
          const Icon = tool.icon
          const isActive = activeTool === tool.id
          return (
            <div key={tool.id} className="relative group">
              <button
                title={`${tool.label} (${tool.shortcut})`}
                onClick={() => {
                  if (tool.action) { onAddSticky?.(); return }
                  setActiveTool(tool.id)
                  setShowColorPicker(false)
                  setShowShapes(false)
                }}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 ${
                  isActive
                    ? "bg-[#FF8E72] text-black shadow-lg shadow-[#FF8E72]/25"
                    : "text-white/40 hover:text-white hover:bg-white/8"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
              {/* Tooltip */}
              <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap">
                <div className="bg-[#0D0F14] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white shadow-xl flex items-center gap-1.5">
                  {tool.label}
                  <kbd className="text-[9px] bg-white/10 rounded px-1 py-0.5">{tool.shortcut}</kbd>
                </div>
              </div>
            </div>
          )
        })}

        {/* ── Shapes button (shows flyout) ── */}
        <div className="w-7 h-px bg-white/8 my-1" />
        <div className="relative group">
          <button
            title="Shapes"
            onClick={() => {
              setShowShapes(v => !v)
              setShowColorPicker(false)
            }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 relative ${
              isShapeActive || showShapes
                ? "bg-[#FF8E72] text-black shadow-lg shadow-[#FF8E72]/25"
                : "text-white/40 hover:text-white hover:bg-white/8"
            }`}
          >
            <ShapeIcon className="w-4 h-4" />
            {/* Small arrow indicator */}
            <span className="absolute -right-0.5 -bottom-0.5 w-2.5 h-2.5 rounded-full bg-[#141720] flex items-center justify-center">
              <ChevronRight className="w-1.5 h-1.5 text-white/40" />
            </span>
          </button>
          <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap">
            <div className="bg-[#0D0F14] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white shadow-xl">
              Shapes
            </div>
          </div>
        </div>

        {/* ── Divider ── */}
        <div className="w-7 h-px bg-white/8 my-1" />

        {/* ── Color swatch ── */}
        <div className="relative group">
          <button
            title="Colors & brush"
            onClick={() => {
              setShowColorPicker(v => !v)
              setShowShapes(false)
            }}
            className={`w-8 h-8 rounded-xl border-2 transition-all hover:scale-105 ${
              showColorPicker ? "border-white scale-105 shadow-lg" : "border-white/25 hover:border-white/50"
            }`}
            style={{ backgroundColor: activeColor }}
          />
          <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap">
            <div className="bg-[#0D0F14] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white shadow-xl">
              Color & brush
            </div>
          </div>
        </div>

        {/* ── Divider ── */}
        <div className="w-7 h-px bg-white/8 my-1" />

        {/* ── Undo / Redo / Clear ── */}
        {[
          { icon: Undo2, onClick: onUndo, label: "Undo (Ctrl+Z)", danger: false },
          { icon: Redo2, onClick: onRedo, label: "Redo (Ctrl+Shift+Z)", danger: false },
          { icon: Trash2, onClick: onClear, label: "Clear canvas", danger: true },
        ].map(({ icon: Icon, onClick, label, danger }) => (
          <div key={label} className="relative group">
            <button
              onClick={onClick}
              title={label}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                danger
                  ? "text-white/40 hover:text-red-400 hover:bg-red-500/10"
                  : "text-white/40 hover:text-white hover:bg-white/8"
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
            <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap">
              <div className="bg-[#0D0F14] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white shadow-xl">
                {label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Flyouts rendered outside toolbar (no clipping) ── */}
      {showShapes && (
        <ShapesFlyout
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          onClose={() => setShowShapes(false)}
        />
      )}

      {showColorPicker && (
        <ColorPicker
          activeColor={activeColor}
          setActiveColor={setActiveColor}
          strokeWidth={strokeWidth}
          setStrokeWidth={setStrokeWidth}
          opacity={opacity}
          setOpacity={setOpacity}
          onClose={() => setShowColorPicker(false)}
        />
      )}
    </>
  )
}
