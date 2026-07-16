"use client"

import React from "react"
import { Minus, Square, Circle, Triangle } from "lucide-react"

const SHAPES = [
  { id: "line", icon: Minus, label: "Line" },
  { id: "rectangle", icon: Square, label: "Rectangle" },
  { id: "circle", icon: Circle, label: "Circle" },
  { id: "triangle", icon: Triangle, label: "Triangle" },
]

export default function ShapeTools({ activeTool, setActiveTool }) {
  return (
    <div className="flex items-center gap-1 bg-[#141720] border border-white/8 rounded-xl p-1">
      {SHAPES.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          title={label}
          onClick={() => setActiveTool(id)}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
            activeTool === id
              ? "bg-[#FF8E72] text-black"
              : "text-white/50 hover:text-white hover:bg-white/8"
          }`}
        >
          <Icon className="w-4 h-4" />
        </button>
      ))}
    </div>
  )
}
