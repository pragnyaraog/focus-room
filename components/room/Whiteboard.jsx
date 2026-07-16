'use client';

import React, { useRef, useState } from 'react';
import { Pencil, Eraser, Trash2, Sparkles } from 'lucide-react';

export default function Whiteboard() {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState('pencil'); // pencil, eraser
  const [color, setColor] = useState('#D98372');
  const [lines, setLines] = useState([]);
  const [currentPoints, setCurrentPoints] = useState([]);
  const [brushSize, setBrushSize] = useState(3);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    // Support touch and mouse events
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const handleStart = (e) => {
    setIsDrawing(true);
    const coords = getCoordinates(e);
    setCurrentPoints([coords]);
  };

  const handleMove = (e) => {
    if (!isDrawing) return;
    const coords = getCoordinates(e);
    setCurrentPoints(prev => [...prev, coords]);
  };

  const handleEnd = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (currentPoints.length > 1) {
      setLines(prev => [...prev, { points: currentPoints, color, tool, brushSize }]);
    }
    setCurrentPoints([]);
  };

  const clearCanvas = () => {
    setLines([]);
  };

  return (
    <div className="flex flex-col h-full bg-[#181F32] border border-white/[0.06] rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between px-3 py-2 bg-[#121826] border-b border-white/[0.04] text-xs gap-2 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider">Shared Board</span>
          <div className="w-px h-3.5 bg-white/[0.06]" />

          {/* Draw vs Erase */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setTool('pencil')}
              className={`p-1.5 rounded-md transition-colors ${
                tool === 'pencil' ? 'bg-[#D98372]/15 text-[#D98372]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
              title="Pencil"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTool('eraser')}
              className={`p-1.5 rounded-md transition-colors ${
                tool === 'eraser' ? 'bg-[#D98372]/15 text-[#D98372]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
              title="Eraser"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-px h-3.5 bg-white/[0.06]" />

          {/* Color Presets */}
          {tool === 'pencil' && (
            <div className="flex items-center gap-1.5">
              {['#D98372', '#10B981', '#FBBF24', '#94A3B8'].map(c => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-3.5 h-3.5 rounded-full border transition-all ${
                    color === c ? 'border-white scale-110' : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          )}

          <div className="w-px h-3.5 bg-white/[0.06]" />

          {/* Brush Size Slider */}
          <div className="flex items-center gap-1.5 text-[#94A3B8]">
            <span className="text-[9px]">Size:</span>
            <input
              type="range"
              min="1"
              max="12"
              value={brushSize}
              onChange={e => setBrushSize(parseInt(e.target.value))}
              className="w-16 h-1 bg-[#0B0F19] rounded-lg appearance-none cursor-pointer accent-[#D98372]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={clearCanvas}
            className="flex items-center gap-1 px-2 py-1 text-[10px] text-red-400 hover:text-red-300 font-semibold transition-colors bg-red-500/5 hover:bg-red-500/10 rounded-md border border-red-500/10"
          >
            <Trash2 className="w-3 h-3" /> Clear
          </button>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="flex-1 relative bg-[#121826]/30">
        <svg
          ref={canvasRef}
          onMouseDown={handleStart}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={handleStart}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
          className="absolute inset-0 w-full h-full cursor-crosshair touch-none select-none"
        >
          {/* Render existing paths */}
          {lines.map((line, idx) => (
            <path
              key={idx}
              d={`M ${line.points.map(p => `${p.x} ${p.y}`).join(' L ')}`}
              fill="none"
              stroke={line.tool === 'eraser' ? '#181F32' : line.color}
              strokeWidth={line.tool === 'eraser' ? line.brushSize * 4 : line.brushSize}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Render current path */}
          {currentPoints.length > 1 && (
            <path
              d={`M ${currentPoints.map(p => `${p.x} ${p.y}`).join(' L ')}`}
              fill="none"
              stroke={tool === 'eraser' ? '#181F32' : color}
              strokeWidth={tool === 'eraser' ? brushSize * 4 : brushSize}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>

        {/* Live cursors indicator simulation */}
        <div className="absolute top-8 left-12 pointer-events-none flex items-center gap-1.5 select-none animate-pulse">
          <div className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
          <span className="text-[9px] bg-[#181F32] border border-white/[0.08] text-[#10B981] px-1.5 py-0.5 rounded-md font-semibold font-mono">
            Priya S. is sketching...
          </span>
        </div>
      </div>
    </div>
  );
}
