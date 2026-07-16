"use client"

import React, { useState, useRef, useEffect } from "react"

const PRESET_COLORS = [
  "#FFFFFF", "#FF8E72", "#FBBF24", "#10B981",
  "#8B5CF6", "#3B82F6", "#EF4444", "#06B6D4",
  "#F472B6", "#84CC16", "#1A1A1A", "#6B7280",
]

const STROKE_WIDTHS = [1, 2, 4, 6, 10, 16]

export default function ColorPicker({
  activeColor,
  setActiveColor,
  strokeWidth,
  setStrokeWidth,
  opacity,
  setOpacity,
  onClose,
}) {
  const [customColor, setCustomColor] = useState(activeColor)
  const ref = useRef(null)

  // Close on outside click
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
      className="fixed z-[9999] bg-[#1A1F2E] border border-white/12 rounded-2xl p-4 shadow-2xl w-[220px]"
      style={{ left: 64, top: 120 }}
    >
      <p className="text-[11px] font-semibold text-white/60 uppercase tracking-wider mb-3">Color</p>

      {/* Preset colors */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        {PRESET_COLORS.map(color => (
          <button
            key={color}
            onClick={() => setActiveColor(color)}
            className="w-10 h-10 rounded-xl border-2 transition-all hover:scale-110 active:scale-95"
            style={{
              backgroundColor: color,
              borderColor: activeColor === color ? "white" : "transparent",
              boxShadow: activeColor === color ? `0 0 0 1px white` : "none",
            }}
          />
        ))}
      </div>

      {/* Custom color */}
      <div className="flex items-center gap-2 mb-4">
        <div className="relative">
          <input
            type="color"
            value={customColor}
            onChange={e => setCustomColor(e.target.value)}
            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          />
          <div
            className="w-10 h-10 rounded-xl border-2 border-white/20"
            style={{ backgroundColor: customColor }}
          />
        </div>
        <button
          onClick={() => setActiveColor(customColor)}
          className="flex-1 h-10 text-xs text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors font-medium"
        >
          Use Custom
        </button>
      </div>

      {/* Opacity */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-[11px] text-white/50">Opacity</label>
          <span className="text-[11px] text-white font-mono">{Math.round(opacity * 100)}%</span>
        </div>
        <input
          type="range" min="0.05" max="1" step="0.05"
          value={opacity}
          onChange={e => setOpacity(parseFloat(e.target.value))}
          className="w-full h-1.5 rounded-full accent-[#FF8E72] cursor-pointer"
        />
      </div>

      {/* Stroke width */}
      <div>
        <label className="text-[11px] text-white/50 block mb-2">Stroke Width</label>
        <div className="grid grid-cols-3 gap-1.5">
          {STROKE_WIDTHS.map(w => (
            <button
              key={w}
              onClick={() => setStrokeWidth(w)}
              className={`flex flex-col items-center gap-1.5 py-2 px-1 rounded-xl border transition-all ${
                strokeWidth === w
                  ? "border-[#FF8E72] bg-[#FF8E72]/15 text-[#FF8E72]"
                  : "border-white/8 hover:bg-white/8 text-white"
              }`}
            >
              <div
                className="rounded-full bg-current"
                style={{ width: Math.min(w + 2, 14), height: Math.min(w + 2, 14) }}
              />
              <span className="text-[9px] font-mono">{w}px</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
