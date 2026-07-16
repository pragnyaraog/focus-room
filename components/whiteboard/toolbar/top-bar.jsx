"use client"

import React from "react"
import { Grid3X3, Circle, Square, Download, Link2 } from "lucide-react"
import ZoomControls from "../zoom-controls"

const BG_OPTIONS = [
  { id: "graph", icon: Grid3X3, label: "Graph" },
  { id: "dot", icon: Circle, label: "Dot" },
  { id: "blank", icon: Square, label: "Blank" },
]

export default function TopBar({ zoom, setZoom, background, setBackground, onExportPNG }) {
  const handleZoomIn = () => setZoom(z => Math.min(z + 10, 200))
  const handleZoomOut = () => setZoom(z => Math.max(z - 10, 25))
  const handleReset = () => setZoom(100)

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href)
      .then(() => alert("Board link copied!"))
      .catch(() => {})
  }

  return (
    <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/6 bg-[#0D0F14] shrink-0">
      {/* Background mode */}
      <div className="flex items-center gap-0.5 bg-white/5 rounded-lg p-0.5">
        {BG_OPTIONS.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => setBackground(id)}
            title={`${label} background`}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] transition-all ${
              background === id
                ? "bg-[#FF8E72] text-black font-semibold"
                : "text-text-body/50 hover:text-white"
            }`}
          >
            <Icon className="w-3 h-3" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* Zoom controls */}
      <ZoomControls zoom={zoom} setZoom={setZoom} />

      {/* Export / Share */}
      <div className="flex items-center gap-1">
        <button
          onClick={onExportPNG}
          title="Export as PNG"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] text-text-body/60 hover:text-white hover:bg-white/8 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Export PNG</span>
        </button>
        <button
          onClick={copyLink}
          title="Copy share link"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] text-text-body/60 hover:text-white hover:bg-white/8 transition-colors"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Share</span>
        </button>
        <div className="flex items-center gap-1 ml-1 text-[10px] font-mono text-text-body/35">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          local only
        </div>
      </div>
    </div>
  )
}
