"use client"

import React from "react"
import { ZoomIn, ZoomOut, Maximize2 } from "lucide-react"

export default function ZoomControls({ zoom, setZoom }) {
  return (
    <div className="flex items-center gap-1 bg-[#141720] border border-white/8 rounded-xl p-1">
      <button
        onClick={() => setZoom(z => Math.max(z - 10, 25))}
        title="Zoom out"
        className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/8 transition-all"
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>
      <button
        onClick={() => setZoom(100)}
        title="Reset zoom"
        className="min-w-[48px] h-7 rounded-lg text-[11px] font-mono font-semibold text-white hover:bg-white/8 transition-colors px-1"
      >
        {zoom}%
      </button>
      <button
        onClick={() => setZoom(z => Math.min(z + 10, 300))}
        title="Zoom in"
        className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/8 transition-all"
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>
      <div className="w-px h-4 bg-white/10 mx-0.5" />
      <button
        onClick={() => setZoom(100)}
        title="Fit to screen"
        className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/8 transition-all"
      >
        <Maximize2 className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
