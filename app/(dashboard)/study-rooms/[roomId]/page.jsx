/**
 * AUDIT OF HARDCODED / MOCK DATA IN STUDY ROOM PAGE:
 * 1. Hardcoded initial chat messages (Priya, You, Rohan discussing SN1 vs SN2 mechanisms).
 * 2. Hardcoded reactions array ("Rohan reacted 👍 to a message").
 * 3. Hardcoded room title fallback ("Study Room") instead of fetching real study_rooms record from database.
 * 4. Hardcoded participants list in People tab ("Aarav (Speaking)", "You", "Priya", "Rohan", "Sneha", "Vikram").
 * 5. Hardcoded top active speaker tile ("Aarav") and participant grid tiles ("Priya", "Rohan", "Sneha", "Vikram").
 * 6. Hardcoded session timer counter starting at 2468s (41:08).
 * 7. Unwired Leave button (did not call leaveRoom query to remove user from room_members or unsubscribe channels).
 *
 * FIXES APPLIED:
 * - Real study_rooms record fetched on load via getRoom(supabase, roomId).
 * - Current user registered in room_members via joinRoom(supabase, roomId, userId) without creating duplicate rows on reload.
 * - Real members list loaded via getRoomMembers(supabase, roomId) and updated live via Realtime subscriptions.
 * - Real chat history loaded via getRoomMessages(supabase, roomId) and updated live via Realtime subscriptions.
 * - Chat messages inserted via sendMessage(supabase, roomId, userId, content, 'text') with confirmed 'text' enum value.
 * - Leave button calls leaveRoom(supabase, roomId, userId), unsubscribes Realtime channels, and redirects back to /study-rooms.
 */

'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  Mic, MicOff, Video, VideoOff, Monitor, Hand, LogOut, MessageSquare,
  Maximize2, Minimize2, Check, Plus, Send, Sparkles, BrainCircuit, Pen, Eraser,
  Undo2, Redo2, Trash2, LayoutGrid, Users, X, Paperclip, Smile,
  Square, Circle, Minus, ArrowRight, Type, StickyNote, ZoomIn, ZoomOut,
  Download, MousePointer2, Highlighter, PenLine
} from 'lucide-react';
import useProfileTimezone from '@/hooks/use-profile-timezone';
import { currentTimeHHMM } from '@/lib/timezone';
import { createClient } from '@/lib/supabase/client';
import {
  getRoom,
  joinRoom,
  getRoomMembers,
  getRoomMessages,
  sendMessage,
} from '@/lib/supabase/queries/rooms';
import { leaveRoom as leaveRoomAction } from '@/app/actions/rooms';
import { startStudySession, endStudySession } from '@/app/actions/analytics';


// ── Design Token Palette (Exact Match to Reference Screenshot) ─────────────────
const C = {
  canvas:       '#0B0E17', // Deepest dark navy background
  headerBg:     '#101524', // Header top bar surface
  sidebarBg:    '#101524', // Sidebar surface
  speakerCard:  '#151B2C', // Active speaker card background
  speakerBorder:'#5E6AD2', // Glowing indigo/periwinkle active speaker border
  tileBg:       '#181F32', // Small participant tile background
  tileBorder:   'rgba(255, 255, 255, 0.08)',
  accent:       '#6366F1', // Bright periwinkle/indigo accent
  accentHover:  '#4F46E5',
  accentMuted:  'rgba(99, 102, 241, 0.16)',
  border:       'rgba(255, 255, 255, 0.07)',
  success:      '#10B981', // Live green badge & connection status
  successBg:    'rgba(16, 185, 129, 0.12)',
  error:        '#EF4444', // Red leave button accent
  textPrimary:  '#F8FAFC',
  textSecondary:'#CBD5E1',
  textMuted:    '#8290B0',
  textDim:      '#64748B',
};

function pad(n) { return String(n).padStart(2, '0'); }

// ── Circular Toolbar Action Button Component ──
function CircularBtn({ icon: Icon, onClick, active = false, danger = false, tooltip, hasDropdown = false }) {
  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        onClick={onClick}
        title={tooltip}
        style={{
          width: 46,
          height: 46,
          borderRadius: '50%',
          background: danger
            ? '#EF4444'
            : active
            ? C.accent
            : '#1C2336',
          border: `1.5px solid ${danger ? '#EF4444' : active ? C.accent : 'rgba(255, 255, 255, 0.08)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          color: danger || active ? '#FFFFFF' : C.textSecondary,
          transition: 'all 150ms cubic-bezier(0.16, 1, 0.3, 1)',
          outline: 'none',
          boxShadow: active
            ? '0 4px 14px rgba(99, 102, 241, 0.45)'
            : danger
            ? '0 4px 14px rgba(239, 68, 68, 0.45)'
            : '0 2px 8px rgba(0, 0, 0, 0.2)',
        }}
      >
        <Icon size={19} />
      </button>

    </div>
  );
}

// ── Pure Frontend Interactive Whiteboard Component ──
function WhiteboardView() {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);


  // ── Tool state ──
  const [tool, setTool] = useState('pen'); // pen|highlighter|eraser|line|arrow|rect|circle|text|select
  const [strokeColor, setStrokeColor] = useState('#6366F1');
  const [fillColor, setFillColor] = useState('transparent');
  const [useFill, setUseFill] = useState(false);
  const [strokeSize, setStrokeSize] = useState(3);
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef(null);
  const [history, setHistory] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [textInput, setTextInput] = useState('');
  const [textPos, setTextPos] = useState(null);
  const [showTextInput, setShowTextInput] = useState(false);
  const [stickyNotes, setStickyNotes] = useState([]);
  const [dragNote, setDragNote] = useState(null);
  const dragStart = useRef(null);
  const shapeStart = useRef(null);
  const overlayCanvasRef = useRef(null); // for live shape preview

  const COLORS = ['#6366F1','#10B981','#F59E0B','#EF4444','#3B82F6','#EC4899','#8B5CF6','#FFFFFF','#CBD5E1','#000000'];
  const SIZES = [2, 4, 8, 14, 22];

  // Canvas logical size
  const CW = 2400, CH = 1600;

  const saveHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setHistory(h => [...h, canvas.toDataURL()]);
    setRedoStack([]);
  };

  const undo = () => {
    if (!history.length) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    setRedoStack(r => [canvas.toDataURL(), ...r]);
    const img = new Image();
    img.src = prev;
    img.onload = () => { ctx.clearRect(0,0,CW,CH); ctx.drawImage(img,0,0); };
  };

  const redo = () => {
    if (!redoStack.length) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const next = redoStack[0];
    setRedoStack(r => r.slice(1));
    setHistory(h => [...h, canvas.toDataURL()]);
    const img = new Image();
    img.src = next;
    img.onload = () => { ctx.clearRect(0,0,CW,CH); ctx.drawImage(img,0,0); };
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    saveHistory();
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,CW,CH);
  };

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / zoom * (CW / canvas.offsetWidth),
      y: (e.clientY - rect.top) / zoom * (CH / canvas.offsetHeight),
    };
  };

  const drawShape = (ctx, x0, y0, x1, y1, preview = false) => {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (useFill && tool !== 'line' && tool !== 'arrow') {
      ctx.fillStyle = fillColor;
    }
    if (preview) {
      ctx.globalAlpha = 0.7;
    }
    if (tool === 'rect') {
      ctx.beginPath();
      ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.stroke();
      if (useFill) ctx.fill();
    } else if (tool === 'circle') {
      ctx.beginPath();
      const rx = Math.abs(x1-x0)/2, ry = Math.abs(y1-y0)/2;
      ctx.ellipse(x0+(x1-x0)/2, y0+(y1-y0)/2, rx, ry, 0, 0, Math.PI*2);
      ctx.stroke();
      if (useFill) ctx.fill();
    } else if (tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (tool === 'arrow') {
      const angle = Math.atan2(y1-y0, x1-x0);
      const headLen = Math.max(16, strokeSize * 4);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - headLen*Math.cos(angle-0.4), y1 - headLen*Math.sin(angle-0.4));
      ctx.lineTo(x1 - headLen*Math.cos(angle+0.4), y1 - headLen*Math.sin(angle+0.4));
      ctx.closePath();
      ctx.fillStyle = strokeColor;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const handleMouseDown = (e) => {
    if (e.button === 1 || (e.button === 0 && tool === 'select')) {
      setIsPanning(true);
      panStart.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
      return;
    }
    const pos = getPos(e);
    if (tool === 'text') {
      setTextPos(pos);
      setShowTextInput(true);
      return;
    }
    if (tool === 'sticky') {
      const colors = ['#FCD34D','#86EFAC','#93C5FD','#F9A8D4','#C4B5FD'];
      setStickyNotes(n => [...n, { id: Date.now(), x: pos.x, y: pos.y, color: colors[Math.floor(Math.random()*colors.length)], text: 'Note' }]);
      return;
    }
    saveHistory();
    shapeStart.current = pos;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
  };

  const handleMouseMove = (e) => {
    if (isPanning && panStart.current) {
      setPanOffset({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
      return;
    }
    if (!isDrawing || !shapeStart.current) return;
    const pos = getPos(e);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const overlay = overlayCanvasRef.current;
    const octx = overlay?.getContext('2d');

    if (tool === 'pen' || tool === 'highlighter') {
      ctx.strokeStyle = tool === 'highlighter' ? strokeColor + '66' : strokeColor;
      ctx.lineWidth = tool === 'highlighter' ? strokeSize * 3 : strokeSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    } else if (tool === 'eraser') {
      const sz = strokeSize * 6;
      ctx.clearRect(pos.x - sz/2, pos.y - sz/2, sz, sz);
    } else if (octx) {
      // Shape preview on overlay canvas
      octx.clearRect(0,0,CW,CH);
      drawShape(octx, shapeStart.current.x, shapeStart.current.y, pos.x, pos.y, true);
    }
  };

  const handleMouseUp = (e) => {
    if (isPanning) { setIsPanning(false); panStart.current = null; return; }
    if (!isDrawing || !shapeStart.current) return;
    const pos = getPos(e);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const overlay = overlayCanvasRef.current;
    const octx = overlay?.getContext('2d');
    if (octx) octx.clearRect(0,0,CW,CH);

    if (tool !== 'pen' && tool !== 'highlighter' && tool !== 'eraser') {
      drawShape(ctx, shapeStart.current.x, shapeStart.current.y, pos.x, pos.y, false);
    }
    setIsDrawing(false);
    shapeStart.current = null;
  };

  const commitText = () => {
    if (!textInput.trim() || !textPos) { setShowTextInput(false); setTextInput(''); return; }
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    saveHistory();
    ctx.font = `${strokeSize * 6 + 10}px Inter, sans-serif`;
    ctx.fillStyle = strokeColor;
    ctx.fillText(textInput, textPos.x, textPos.y);
    setShowTextInput(false);
    setTextInput('');
    setTextPos(null);
  };

  const exportPNG = () => {
    const canvas = canvasRef.current;
    const link = document.createElement('a');
    link.download = 'whiteboard.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const getCursor = () => {
    if (tool === 'select' || isPanning) return 'grab';
    if (tool === 'eraser') return 'cell';
    if (tool === 'text') return 'text';
    return 'crosshair';
  };

  const TB_BTN = (active, onClick, title, children) => (
    <button onClick={onClick} title={title} style={{
      background: active ? C.accentMuted : 'transparent',
      border: `1px solid ${active ? C.accent : 'transparent'}`,
      color: active ? C.accent : C.textMuted,
      padding: '6px 8px',
      borderRadius: 7,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transition: 'all 120ms',
      minWidth: 32,
    }}>{children}</button>
  );

  const SEP = () => <div style={{ width: 1, height: 22, background: C.border, flexShrink: 0 }} />;

  return (
    <div style={{
      flex: 1, position: 'relative', borderRadius: 16,
      background: '#0E1422', border: `1.5px solid ${C.border}`,
      overflow: 'hidden', display: 'flex', flexDirection: 'column',
    }}>

      {/* ── TOP TOOLBAR ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '8px 14px', background: '#101524',
        borderBottom: `1px solid ${C.border}`, flexWrap: 'wrap', zIndex: 20,
      }}>

        {/* Draw tools */}
        {TB_BTN(tool==='select', ()=>setTool('select'), 'Select / Pan', <MousePointer2 size={15}/>)}
        {TB_BTN(tool==='pen', ()=>setTool('pen'), 'Pen', <Pen size={15}/>)}
        {TB_BTN(tool==='highlighter', ()=>setTool('highlighter'), 'Highlighter', <Highlighter size={15}/>)}
        {TB_BTN(tool==='eraser', ()=>setTool('eraser'), 'Eraser', <Eraser size={15}/>)}
        <SEP/>
        {/* Shapes */}
        {TB_BTN(tool==='line', ()=>setTool('line'), 'Line', <Minus size={15}/>)}
        {TB_BTN(tool==='arrow', ()=>setTool('arrow'), 'Arrow', <ArrowRight size={15}/>)}
        {TB_BTN(tool==='rect', ()=>setTool('rect'), 'Rectangle', <Square size={15}/>)}
        {TB_BTN(tool==='circle', ()=>setTool('circle'), 'Ellipse', <Circle size={15}/>)}
        <SEP/>
        {/* Text & Sticky */}
        {TB_BTN(tool==='text', ()=>setTool('text'), 'Text', <Type size={15}/>)}
        {TB_BTN(tool==='sticky', ()=>setTool('sticky'), 'Sticky Note', <StickyNote size={15}/>)}
        <SEP/>

        {/* Stroke color */}
        <div style={{ display:'flex', alignItems:'center', gap:4 }}>
          {COLORS.map(col => (
            <button
              key={col}
              onClick={()=>setStrokeColor(col)}
              title={col}
              style={{
                width: 18, height: 18, borderRadius: '50%',
                background: col, border: strokeColor===col ? '2px solid #fff' : '2px solid transparent',
                cursor: 'pointer', padding: 0, flexShrink: 0,
              }}
            />
          ))}
          {/* Custom color */}
          <input type="color" value={strokeColor} onChange={e=>setStrokeColor(e.target.value)}
            title="Custom stroke color"
            style={{ width:22, height:22, borderRadius:4, border:'none', cursor:'pointer', background:'transparent', padding:0 }}/>
        </div>
        <SEP/>

        {/* Fill toggle + color */}
        <button onClick={()=>setUseFill(f=>!f)} title="Toggle Fill" style={{
          fontSize: 11, padding: '4px 8px', borderRadius: 6, cursor: 'pointer',
          background: useFill ? C.accentMuted : 'transparent',
          border: `1px solid ${useFill ? C.accent : C.border}`,
          color: useFill ? C.accent : C.textMuted,
        }}>Fill</button>
        {useFill && (
          <input type="color" value={fillColor === 'transparent' ? '#ffffff' : fillColor}
            onChange={e=>setFillColor(e.target.value)} title="Fill color"
            style={{ width:22, height:22, borderRadius:4, border:'none', cursor:'pointer', padding:0 }}/>
        )}
        <SEP/>

        {/* Stroke size */}
        <div style={{ display:'flex', alignItems:'center', gap:4 }}>
          {SIZES.map(sz => (
            <button key={sz} onClick={()=>setStrokeSize(sz)} title={`Size ${sz}`}
              style={{
                width: 28, height: 28, borderRadius: 6, cursor: 'pointer',
                background: strokeSize===sz ? C.accentMuted : 'transparent',
                border: `1px solid ${strokeSize===sz ? C.accent : 'transparent'}`,
                display:'flex', alignItems:'center', justifyContent:'center',
              }}>
              <div style={{ width: Math.min(sz*1.8,20), height: Math.min(sz*1.8,20), borderRadius:'50%', background: strokeColor }} />
            </button>
          ))}
        </div>
        <SEP/>

        {/* Undo / Redo */}
        {TB_BTN(false, undo, 'Undo', <Undo2 size={15}/>)}
        {TB_BTN(false, redo, 'Redo', <Redo2 size={15}/>)}
        <SEP/>

        {/* Zoom */}
        {TB_BTN(false, ()=>setZoom(z=>Math.min(z+0.25, 4)), 'Zoom In', <ZoomIn size={15}/>)}
        <span style={{ fontSize:11, color: C.textMuted, minWidth:34, textAlign:'center' }}>{Math.round(zoom*100)}%</span>
        {TB_BTN(false, ()=>setZoom(z=>Math.max(z-0.25, 0.25)), 'Zoom Out', <ZoomOut size={15}/>)}
        {TB_BTN(false, ()=>{setZoom(1);setPanOffset({x:0,y:0});}, 'Reset View', <span style={{fontSize:10}}>1:1</span>)}
        <SEP/>

        {/* Export & Clear */}
        {TB_BTN(false, exportPNG, 'Export PNG', <Download size={15}/>)}
        <button onClick={clearCanvas} title="Clear Canvas" style={{
          background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)',
          color:'#F87171', padding:'6px 8px', borderRadius:7, cursor:'pointer',
          display:'flex', alignItems:'center', gap:4, fontSize:12,
        }}>
          <Trash2 size={13}/> Clear
        </button>
      </div>

      {/* ── CANVAS AREA ── */}
      <div style={{
        flex: 1, overflow: 'hidden', position: 'relative',
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1.2px, transparent 1.2px)',
        backgroundSize: `${24*zoom}px ${24*zoom}px`,
        backgroundPosition: `${panOffset.x}px ${panOffset.y}px`,
        cursor: getCursor(),
      }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={e => {
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) {
            setZoom(z => Math.max(0.25, Math.min(4, z - e.deltaY*0.002)));
          } else {
            setPanOffset(p => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
          }
        }}
      >
        {/* Main draw canvas */}
        <canvas
          ref={canvasRef}
          width={CW}
          height={CH}
          style={{
            position: 'absolute',
            top: panOffset.y,
            left: panOffset.x,
            width: CW * zoom,
            height: CH * zoom,
            imageRendering: 'crisp-edges',
          }}
        />

        {/* Overlay canvas for live shape preview */}
        <canvas
          ref={overlayCanvasRef}
          width={CW}
          height={CH}
          style={{
            position: 'absolute',
            top: panOffset.y,
            left: panOffset.x,
            width: CW * zoom,
            height: CH * zoom,
            pointerEvents: 'none',
          }}
        />

        {/* Sticky Notes layer */}
        {stickyNotes.map((note) => (
          <div
            key={note.id}
            onMouseDown={ev => {
              ev.stopPropagation();
              setDragNote(note.id);
              dragStart.current = {
                mx: ev.clientX, my: ev.clientY,
                nx: note.x * zoom + panOffset.x,
                ny: note.y * zoom + panOffset.y,
              };
            }}
            onMouseMove={ev => {
              if (dragNote !== note.id || !dragStart.current) return;
              const nx = (ev.clientX - dragStart.current.mx + dragStart.current.nx - panOffset.x) / zoom;
              const ny = (ev.clientY - dragStart.current.my + dragStart.current.ny - panOffset.y) / zoom;
              setStickyNotes(ns => ns.map(n => n.id===note.id ? {...n,x:nx,y:ny} : n));
            }}
            onMouseUp={() => setDragNote(null)}
            style={{
              position: 'absolute',
              left: note.x * zoom + panOffset.x,
              top: note.y * zoom + panOffset.y,
              width: 160,
              background: note.color,
              borderRadius: 8,
              padding: 10,
              color: '#101524',
              fontSize: 12,
              fontWeight: 600,
              boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
              cursor: 'move',
              zIndex: 5,
              userSelect: 'none',
            }}
          >
            <textarea
              defaultValue={note.text}
              onChange={ev => setStickyNotes(ns => ns.map(n => n.id===note.id ? {...n,text:ev.target.value} : n))}
              onMouseDown={ev=>ev.stopPropagation()}
              style={{
                width: '100%', background: 'transparent', border: 'none',
                outline: 'none', resize: 'none', fontSize: 12, fontWeight: 600,
                color: '#101524', fontFamily: 'Inter, sans-serif', lineHeight: 1.4,
                minHeight: 60, cursor: 'text',
              }}
            />
            <button
              onMouseDown={ev=>ev.stopPropagation()}
              onClick={()=>setStickyNotes(ns=>ns.filter(n=>n.id!==note.id))}
              style={{
                position:'absolute', top:4, right:4, background:'rgba(0,0,0,0.15)',
                border:'none', borderRadius:'50%', width:18, height:18, cursor:'pointer',
                display:'flex', alignItems:'center', justifyContent:'center', padding:0,
              }}
            >×</button>
          </div>
        ))}

        {/* Floating text input when text tool is active */}
        {showTextInput && textPos && (
          <div style={{
            position: 'absolute',
            left: textPos.x * zoom + panOffset.x,
            top: textPos.y * zoom + panOffset.y,
            zIndex: 20,
          }}>
            <input
              autoFocus
              value={textInput}
              onChange={e=>setTextInput(e.target.value)}
              onKeyDown={e=>{ if(e.key==='Enter') commitText(); if(e.key==='Escape'){setShowTextInput(false);setTextInput('');} }}
              placeholder="Type text..."
              style={{
                background: '#1A2133', border: `2px solid ${strokeColor}`,
                borderRadius: 6, color: strokeColor,
                fontSize: strokeSize*6+10,
                padding: '4px 10px', outline: 'none',
                fontFamily: 'Inter, sans-serif', minWidth: 140,
              }}
            />
            <button onClick={commitText} style={{
              marginLeft:6, background: C.accent, border:'none', color:'#fff',
              borderRadius:6, padding:'6px 12px', cursor:'pointer', fontSize:12,
            }}>Add</button>
          </div>
        )}
      </div>

      {/* ── STATUS BAR ── */}
      <div style={{
        padding: '4px 14px', background: '#0B0E17',
        borderTop: `1px solid ${C.border}`,
        display: 'flex', alignItems: 'center', gap: 16,
        fontSize: 11, color: C.textDim,
      }}>
        <span>Tool: <b style={{color:C.textMuted}}>{tool}</b></span>
        <span>Zoom: <b style={{color:C.textMuted}}>{Math.round(zoom*100)}%</b></span>
        <span>Ctrl+Scroll to zoom · Middle-click drag to pan</span>
      </div>
    </div>
  );
}

// ── Main Study Room Component (End-to-End Wired with Real Supabase Data & Realtime) ──
export default function StudyRoomPage() {
  const router = useRouter();
  const params = useParams();
  const roomId = params?.roomId || '';
  const containerRef = useRef(null);
  const ianaTz = useProfileTimezone();
  const supabase = createClient();

  // ── Supabase & User State ──
  const [currentUser, setCurrentUser] = useState(null);
  const [currentUserProfile, setCurrentUserProfile] = useState(null);
  const [roomData, setRoomData] = useState(null);
  const [roomMembers, setRoomMembers] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [roomLoading, setRoomLoading] = useState(true);
  const [roomError, setRoomError] = useState(null);

  // Realtime channel refs
  const msgChannelRef = useRef(null);
  const mbrChannelRef = useRef(null);
  const studySessionIdRef = useRef(null);

  // ── Load Real Room Data & Setup Realtime Subscriptions ──
  useEffect(() => {
    if (!roomId) return;
    let isMounted = true;

    async function initRoom() {
      try {
        setRoomLoading(true);

        // 1. Get authenticated user
        const { data: { user } } = await supabase.auth.getUser();
        if (isMounted) setCurrentUser(user);

        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .maybeSingle();
          if (isMounted) setCurrentUserProfile(profile);

          // Start the study session
          try {
            const { data: sessionId } = await startStudySession(roomId);
            if (sessionId) {
              studySessionIdRef.current = sessionId;
            }
          } catch (sessionErr) {
            console.error('Failed to start study session:', sessionErr);
          }
        }

        // 2. Fetch room details from study_rooms table
        const { data: room, error: roomErr } = await getRoom(supabase, roomId);
        if (roomErr || !room) {
          if (isMounted) {
            setRoomError(roomErr?.message || 'Study room not found.');
            setRoomLoading(false);
          }
          return;
        }
        if (isMounted) setRoomData(room);

        // 3. Register user as room_members row (prevents duplicates on reload)
        if (user) {
          await joinRoom(supabase, roomId, user.id);
        }

        // 4. Fetch initial members from room_members + profiles
        const { data: members } = await getRoomMembers(supabase, roomId);
        if (isMounted && members) setRoomMembers(members);

        // 5. Fetch initial chat messages from room_messages + profiles
        const { data: messages } = await getRoomMessages(supabase, roomId);
        if (isMounted && messages) {
          const formatted = messages.map((m) => ({
            id: m.id,
            sender_id: m.sender_id,
            sender: m.profiles?.full_name || (user && m.sender_id === user.id ? 'You' : 'Member'),
            avatar: m.profiles?.avatar_url,
            text: m.content,
            type: m.type,
            file_url: m.file_url,
            time: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
            isSelf: user ? m.sender_id === user.id : false,
          }));
          setChatMessages(formatted);
        }
      } catch (err) {
        console.error('Error initializing study room:', err);
        if (isMounted) setRoomError('Failed to load room data.');
      } finally {
        if (isMounted) setRoomLoading(false);
      }
    }

    initRoom();

    // 6. Subscribe to Realtime INSERT events on room_messages
    const msgChannel = supabase
      .channel(`room_messages:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'room_messages',
          filter: `room_id=eq.${roomId}`,
        },
        async (payload) => {
          const newMsg = payload.new;
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, avatar_url')
            .eq('id', newMsg.sender_id)
            .maybeSingle();

          const { data: { user: activeUser } } = await supabase.auth.getUser();

          setChatMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [
              ...prev,
              {
                id: newMsg.id,
                sender_id: newMsg.sender_id,
                sender: profile?.full_name || (activeUser && newMsg.sender_id === activeUser.id ? 'You' : 'Member'),
                avatar: profile?.avatar_url,
                text: newMsg.content,
                type: newMsg.type,
                file_url: newMsg.file_url,
                time: new Date(newMsg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
                isSelf: activeUser ? newMsg.sender_id === activeUser.id : false,
              },
            ];
          });
        }
      )
      .subscribe();
    msgChannelRef.current = msgChannel;

    // 7. Subscribe to Realtime changes on room_members (INSERT, DELETE)
    const mbrChannel = supabase
      .channel(`room_members:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_members',
          filter: `room_id=eq.${roomId}`,
        },
        async () => {
          const { data: updated } = await getRoomMembers(supabase, roomId);
          if (updated && isMounted) setRoomMembers(updated);
        }
      )
      .subscribe();
    mbrChannelRef.current = mbrChannel;

    return () => {
      isMounted = false;
      if (msgChannelRef.current) supabase.removeChannel(msgChannelRef.current);
      if (mbrChannelRef.current) supabase.removeChannel(mbrChannelRef.current);

      // End the study session
      if (studySessionIdRef.current) {
        endStudySession(studySessionIdRef.current).catch(err => {
          console.error('Failed to end study session:', err);
        });
      }
    };
  }, [roomId]);

  const roomName = roomData?.name || 'Study Room';
  const roomCode = roomData?.room_code || '';
  if (roomCode) {
    console.log("=== INVITE MODAL: DEVELOPMENT LOGS ===");
    console.log("room_code shown in the Invite modal:", roomCode);
  }
  const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/study-rooms/${roomId}` : '';


  // ── Invite Modal State ──
  const [showInviteModal, setShowInviteModal] = useState(false);

  // ── Fullscreen State ──
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Auto-enter fullscreen when room opens
  useEffect(() => {
    const enterFullscreen = async () => {
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else if (document.documentElement.webkitRequestFullscreen) {
          await document.documentElement.webkitRequestFullscreen();
        }
        setIsFullscreen(true);
      } catch (e) {
        // Fullscreen may be blocked by browser policy
      }
    };
    enterFullscreen();

    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (e) {}
  };

  // ── Session Time Counter (starts at 0) ──
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${pad(m)}:${pad(s)}`;
  };

  // ── Navigation & Control Panel States ──
  const [activeTab, setActiveTab] = useState('Chat'); // 'Chat' | 'AI' | 'People' | 'Board'
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);

  // ── Interactive Control Buttons + Real Media Streams ──
  const [isMicOn, setIsMicOn] = useState(false);
  const [isCamOn, setIsCamOn] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [mediaError, setMediaError] = useState('');

  // Stream refs
  const localStreamRef = useRef(null);   // camera + mic stream
  const screenStreamRef = useRef(null);  // screen share stream
  const selfVideoRef = useRef(null);     // <video> element for 'You' tile
  const speakerVideoRef = useRef(null);  // <video> element for main speaker (screen share)

  // Scroll refs for chat panels
  const chatEndRef = useRef(null);
  const aiEndRef = useRef(null);

  // Attach stream to video elements
  const attachStream = (ref, stream) => {
    if (ref.current) {
      ref.current.srcObject = stream;
    }
  };

  // ── TOGGLE MICROPHONE ──
  const toggleMic = async () => {
    setMediaError('');
    if (!isMicOn) {
      try {
        if (localStreamRef.current) {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          audioStream.getAudioTracks().forEach(track => {
            localStreamRef.current.addTrack(track);
          });
        } else {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          localStreamRef.current = stream;
        }
        setIsMicOn(true);
      } catch (err) {
        setMediaError('Microphone access denied. Please allow mic permissions.');
      }
    } else {
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach(track => track.stop());
      }
      setIsMicOn(false);
    }
  };

  // ── TOGGLE CAMERA ──
  const toggleCam = async () => {
    setMediaError('');
    if (!isCamOn) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720, facingMode: 'user' },
          audio: isMicOn,
        });
        if (localStreamRef.current) {
          localStreamRef.current.getVideoTracks().forEach(track => track.stop());
        }
        localStreamRef.current = stream;
        attachStream(selfVideoRef, stream);
        setIsCamOn(true);
      } catch (err) {
        setMediaError('Camera access denied. Please allow camera permissions.');
      }
    } else {
      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach(track => track.stop());
      }
      if (selfVideoRef.current) selfVideoRef.current.srcObject = null;
      setIsCamOn(false);
    }
  };

  // ── TOGGLE SCREEN SHARE ──
  const toggleScreenShare = async () => {
    setMediaError('');
    if (!isScreenSharing) {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { cursor: 'always' },
          audio: false,
        });
        screenStreamRef.current = stream;
        attachStream(speakerVideoRef, stream);

        stream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
          if (speakerVideoRef.current) speakerVideoRef.current.srcObject = null;
        };
        setIsScreenSharing(true);
      } catch (err) {
        if (err.name !== 'NotAllowedError') {
          setMediaError('Screen share failed. Please try again.');
        }
      }
    } else {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(track => track.stop());
        screenStreamRef.current = null;
      }
      if (speakerVideoRef.current) speakerVideoRef.current.srcObject = null;
      setIsScreenSharing(false);
    }
  };

  // Cleanup all streams on unmount
  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, []);

  // ── Chat Input State ──
  const [chatInput, setChatInput] = useState('');

  // ── AI Convo ──
  const [aiInput, setAiInput] = useState('');
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [aiMessages, setAiMessages] = useState([
    {
      id: 'ai-0',
      sender: 'AI Tutor',
      text: '👋 Hi! I am your AI Study Partner. Ask me anything about your current topic and I will explain it clearly with examples.',
    },
  ]);

  const AI_SUGGESTIONS = [
    'Explain key concepts of this topic',
    'Summarize our session',
    'Give me a practice problem',
  ];

  // Auto scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Auto scroll AI to bottom
  useEffect(() => {
    aiEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages, isAiTyping]);

  // ── Real Chat Handler ──
  const handleSendChat = async () => {
    if (!chatInput.trim() || !currentUser) return;
    const content = chatInput.trim();
    setChatInput('');

    const { error } = await sendMessage(supabase, roomId, currentUser.id, content, 'text');
    if (error) {
      console.error('Error sending chat message:', error);
      alert('Failed to send message: ' + (error.message || 'Unknown error'));
    }
  };

  const AI_RESPONSES = [
    'Great question! Let\'s analyze this topic step by step.',
    'Here is a clear summary of the core concept to keep in mind.',
    'Here is a practice problem based on this study room\'s topic.',
  ];

  const handleSendAI = (query) => {
    const text = query || aiInput.trim();
    if (!text) return;
    setAiInput('');

    setAiMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'You', text },
    ]);

    setIsAiTyping(true);
    setTimeout(() => {
      const response = AI_RESPONSES[Math.floor(Math.random() * AI_RESPONSES.length)];
      setAiMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'AI Tutor',
          text: response,
        },
      ]);
      setIsAiTyping(false);
    }, 1400 + Math.random() * 800);
  };

  const handleCopyInvite = () => {
    setShowInviteModal(true);
  };

  const handleCopyLink = (text) => {
    navigator.clipboard?.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  const handleLeave = async () => {
    if (currentUser) {
      await leaveRoomAction(roomId);
    }
    if (msgChannelRef.current) supabase.removeChannel(msgChannelRef.current);
    if (mbrChannelRef.current) supabase.removeChannel(mbrChannelRef.current);

    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    router.push('/study-rooms');
  };

  return (
    <>
    <style>{`
      @keyframes bounce {
        0%, 80%, 100% { transform: translateY(0); opacity: 0.6; }
        40%            { transform: translateY(-5px); opacity: 1; }
      }
      ::-webkit-scrollbar { width: 4px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: #2A3250; border-radius: 4px; }
    `}</style>
    <div style={{
      height: '100vh',
      width: '100vw',
      background: C.canvas,
      display: 'flex',
      flexDirection: 'column',
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      color: C.textPrimary,
      overflow: 'hidden',
      userSelect: 'none',
    }}>

      {/* ── TOP HEADER BAR ── */}
      <header style={{
        height: 56,
        background: C.headerBg,
        borderBottom: `1px solid ${C.border}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        flexShrink: 0,
        zIndex: 10,
      }}>
        {/* Left Header Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {/* Room Title */}
          <h1 style={{
            fontSize: 16,
            fontWeight: 600,
            color: C.textPrimary,
            margin: 0,
            letterSpacing: '-0.01em',
          }}>
            {roomName}
          </h1>

          {/* Live Badge */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '3px 10px',
            borderRadius: 14,
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
          }}>
            <div style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: C.success,
              boxShadow: '0 0 8px #10B981',
            }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: C.success }}>
              Live
            </span>
          </div>

          {/* Live Session Counter */}
          <span style={{
            fontSize: 13,
            color: C.textMuted,
            fontVariantNumeric: 'tabular-nums',
            fontWeight: 500,
            marginLeft: 4,
          }}>
            {formatTime(seconds)}
          </span>
        </div>

        {/* Right Header Options */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {/* Connection Quality Indicator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 14,
              height: 14,
              borderRadius: 3,
              border: `1.5px solid ${C.success}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <div style={{ width: 6, height: 6, background: C.success, borderRadius: 1 }} />
            </div>
            <span style={{ fontSize: 13, color: C.textMuted, fontWeight: 400 }}>
              Good connection
            </span>
          </div>

          {/* Fullscreen Toggle Button */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            style={{
              background: 'transparent',
              border: `1px solid ${C.border}`,
              borderRadius: 8,
              color: C.textMuted,
              cursor: 'pointer',
              padding: '6px 8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 150ms',
            }}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>

          {/* Invite Button */}
          <button
            onClick={handleCopyInvite}
            style={{
              padding: '7px 18px',
              borderRadius: 8,
              background: C.accentMuted,
              border: `1px solid ${C.accent}`,
              color: C.accent,
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 150ms',
            }}
          >
            <Plus size={14} />
            Invite
          </button>

          {/* ── INVITE MODAL ── */}
          {showInviteModal && (
            <div
              onClick={() => setShowInviteModal(false)}
              style={{
                position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
                zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: '#151B2C', border: `1px solid ${C.border}`,
                  borderRadius: 16, padding: 28, width: 440, maxWidth: '90vw',
                  boxShadow: '0 24px 60px rgba(0,0,0,0.6)', display: 'flex',
                  flexDirection: 'column', gap: 20,
                }}
              >
                {/* Modal Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: C.textPrimary }}>Invite to Room</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 12, color: C.textMuted }}>Share the link or room code below</p>
                  </div>
                  <button
                    onClick={() => setShowInviteModal(false)}
                    style={{ background: 'transparent', border: 'none', color: C.textMuted, cursor: 'pointer', padding: 4 }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Invite Link */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Invite Link</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      readOnly
                      value={inviteUrl}
                      style={{
                        flex: 1, background: '#0B0E17', border: `1px solid ${C.border}`,
                        borderRadius: 8, padding: '9px 12px', fontSize: 12, color: C.textSecondary,
                        fontFamily: 'monospace', outline: 'none', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}
                    />
                    <button
                      onClick={() => handleCopyLink(inviteUrl)}
                      style={{
                        padding: '9px 16px', background: isCopied ? C.success : C.accent,
                        border: 'none', borderRadius: 8, color: '#fff', fontSize: 12,
                        fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5,
                        whiteSpace: 'nowrap', transition: 'background 200ms',
                      }}
                    >
                      {isCopied ? <Check size={13} /> : null}
                      {isCopied ? 'Copied!' : 'Copy Link'}
                    </button>
                  </div>
                </div>

                {/* Room Code */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Room Code</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <div style={{
                      flex: 1, background: '#0B0E17', border: `1px solid ${C.border}`,
                      borderRadius: 8, padding: '9px 12px', fontSize: 18, fontWeight: 700,
                      fontFamily: 'monospace', color: C.accent, letterSpacing: '0.18em', textAlign: 'center',
                    }}>
                      {roomCode}
                    </div>
                    <button
                      onClick={() => handleCopyLink(roomCode)}
                      style={{
                        padding: '9px 14px', background: '#1C2336', border: `1px solid ${C.border}`,
                        borderRadius: 8, color: C.textSecondary, fontSize: 12,
                        fontWeight: 500, cursor: 'pointer', transition: 'all 150ms',
                      }}
                    >
                      Copy Code
                    </button>
                  </div>
                </div>

                {/* Tip */}
                <p style={{ margin: 0, fontSize: 12, color: C.textDim, textAlign: 'center' }}>
                  Share either the link or the code — others can join from the Study Rooms page
                </p>
              </div>
            </div>
          )}

          {/* Leave Button */}
          <button
            onClick={handleLeave}
            style={{
              padding: '7px 18px',
              borderRadius: 8,
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              color: '#F87171',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 150ms',
            }}
          >
            Leave
          </button>
        </div>
      </header>

      {/* ── MAIN CONTENT WORKSPACE ── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* ── LEFT MAIN STAGE (Speaker View / Whiteboard) ── */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          padding: 16,
          gap: 16,
          background: C.canvas,
          position: 'relative',
        }}>

          {/* If Board Tab is Active -> Render Whiteboard View */}
          {activeTab === 'Board' ? (
            <WhiteboardView />
          ) : (
            /* Standard Speaker Video Grid matching Reference Screenshot */
            <>
              {/* ── TOP ACTIVE SPEAKER TILE: shows screen share stream or avatar ── */}
              <div style={{
                flex: 1,
                background: C.speakerCard,
                borderRadius: 16,
                border: `2px solid ${isScreenSharing ? C.accent : C.speakerBorder}`,
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: isScreenSharing ? '0 0 24px rgba(99,102,241,0.25)' : '0 0 24px rgba(94, 106, 210, 0.15)',
                overflow: 'hidden',
              }}>
                {/* Screen Share Live Preview */}
                <video
                  ref={speakerVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: isScreenSharing ? 'block' : 'none',
                    background: '#000',
                  }}
                />

                {/* Avatar shown when not screen sharing */}
                {!isScreenSharing && (
                  <>
                    {/* Top-Left 'Speaking' Pill */}
                    <div style={{
                      position: 'absolute',
                      top: 16,
                      left: 16,
                      background: 'rgba(42, 50, 79, 0.85)',
                      backdropFilter: 'blur(8px)',
                      borderRadius: 8,
                      padding: '5px 12px',
                      fontSize: 12,
                      fontWeight: 500,
                      color: '#C7D2FE',
                      letterSpacing: '0.01em',
                      zIndex: 2,
                    }}>
                      Speaking
                    </div>

                    {/* Center Avatar Initial — derived from host member or current user */}
                    <div style={{
                      width: 96,
                      height: 96,
                      borderRadius: '50%',
                      background: '#212B42',
                      border: '1.5px solid rgba(255, 255, 255, 0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 34,
                      fontWeight: 500,
                      color: C.textSecondary,
                    }}>
                      {(() => {
                        const host = roomMembers.find((m) => m.role === 'host');
                        const name = host?.profiles?.full_name || currentUserProfile?.full_name || 'You';
                        return name.charAt(0).toUpperCase();
                      })()}
                    </div>
                  </>
                )}

                {/* Screen Sharing label */}
                {isScreenSharing && (
                  <div style={{
                    position: 'absolute',
                    top: 12,
                    left: 12,
                    background: 'rgba(99, 102, 241, 0.85)',
                    backdropFilter: 'blur(8px)',
                    borderRadius: 8,
                    padding: '4px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#fff',
                    zIndex: 3,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}>
                    <Monitor size={13} /> You are sharing your screen
                  </div>
                )}

                {/* Bottom-Left Speaker Name Tag */}
                <div style={{
                  position: 'absolute',
                  bottom: 16,
                  left: 16,
                  background: 'rgba(15, 21, 36, 0.85)',
                  backdropFilter: 'blur(8px)',
                  borderRadius: 8,
                  padding: '5px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  zIndex: 2,
                }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: C.textPrimary }}>
                    {isScreenSharing ? 'You (Screen)' : (() => {
                      const host = roomMembers.find((m) => m.role === 'host');
                      if (host && currentUser && host.user_id === currentUser.id) return 'You';
                      return host?.profiles?.full_name || currentUserProfile?.full_name || 'You';
                    })()}
                  </span>
                  <div style={{
                    width: 12,
                    height: 12,
                    borderRadius: 2,
                    border: `1.5px solid ${C.success}`,
                  }} />
                </div>
              </div>

              {/* ── BOTTOM ROW PARTICIPANT TILES (dynamic from roomMembers) ── */}
              {(() => {
                const MAX_VISIBLE_TILES = 3; // excluding the 'You' tile
                const otherMembers = roomMembers.filter((m) => !currentUser || m.user_id !== currentUser.id);
                const visibleMembers = otherMembers.slice(0, MAX_VISIBLE_TILES);
                const overflowCount = Math.max(0, otherMembers.length - MAX_VISIBLE_TILES);
                const totalCols = 1 + visibleMembers.length + (overflowCount > 0 ? 1 : 0);

                return (
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${Math.max(totalCols, 1)}, 1fr)`,
                    gap: 16,
                    height: 128,
                    flexShrink: 0,
                  }}>

                    {/* Tile: 'You' — shows live camera feed */}
                    <div style={{
                      background: C.tileBg,
                      borderRadius: 14,
                      border: `1px solid ${isCamOn ? C.accent : C.tileBorder}`,
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}>
                      {/* Live Camera Feed */}
                      <video
                        ref={selfVideoRef}
                        autoPlay
                        playsInline
                        muted
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: isCamOn ? 'block' : 'none',
                          transform: 'scaleX(-1)',
                        }}
                      />

                      {/* Avatar fallback when camera is off */}
                      {!isCamOn && (
                        <div style={{
                          width: 44,
                          height: 44,
                          borderRadius: '50%',
                          background: '#232C42',
                          border: '1px solid rgba(255,255,255,0.08)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 16,
                          fontWeight: 500,
                          color: C.textSecondary,
                        }}>
                          {(currentUserProfile?.full_name || 'Y').charAt(0).toUpperCase()}
                        </div>
                      )}

                      {/* Mic muted indicator */}
                      {!isMicOn && (
                        <div style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          background: 'rgba(239,68,68,0.85)',
                          borderRadius: 4,
                          padding: '2px 4px',
                          display: 'flex',
                          alignItems: 'center',
                        }}>
                          <MicOff size={10} color="#fff" />
                        </div>
                      )}

                      <div style={{
                        position: 'absolute',
                        bottom: 8,
                        left: 8,
                        background: 'rgba(15, 21, 36, 0.85)',
                        borderRadius: 6,
                        padding: '3px 8px',
                        fontSize: 11,
                        fontWeight: 500,
                        color: C.textPrimary,
                      }}>
                        You
                      </div>
                    </div>

                    {/* Dynamic tiles for other room members */}
                    {visibleMembers.map((member) => {
                      const memberName = member.profiles?.full_name || 'Member';
                      const initial = memberName.charAt(0).toUpperCase();
                      return (
                        <div key={member.id || member.user_id} style={{
                          background: C.tileBg,
                          borderRadius: 14,
                          border: `1px solid ${C.tileBorder}`,
                          position: 'relative',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                        }}>
                          {/* Top-Right Indicator Box */}
                          <div style={{
                            position: 'absolute',
                            top: 8,
                            right: 8,
                            width: 12,
                            height: 12,
                            borderRadius: 2,
                            border: '1.5px solid #F59E0B',
                          }} />

                          <div style={{
                            width: 44,
                            height: 44,
                            borderRadius: '50%',
                            background: '#232C42',
                            border: '1px solid rgba(255,255,255,0.08)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 16,
                            fontWeight: 500,
                            color: C.textSecondary,
                          }}>
                            {initial}
                          </div>
                          <div style={{
                            position: 'absolute',
                            bottom: 8,
                            left: 8,
                            background: 'rgba(15, 21, 36, 0.85)',
                            borderRadius: 6,
                            padding: '3px 8px',
                            fontSize: 11,
                            fontWeight: 500,
                            color: C.textPrimary,
                          }}>
                            {memberName}
                          </div>
                        </div>
                      );
                    })}

                    {/* Overflow tile — only shown when real member count exceeds visible limit */}
                    {overflowCount > 0 && (
                      <div style={{
                        background: 'transparent',
                        borderRadius: 14,
                        border: '1.5px dashed rgba(255, 255, 255, 0.12)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: C.textMuted,
                        fontSize: 13,
                        fontWeight: 500,
                      }}>
                        +{overflowCount} more
                      </div>
                    )}
                  </div>
                );
              })()}
            </>
          )}
        </div>

        {/* ── RIGHT SIDEBAR (Chat / AI / People / Board Tabs) ── */}
        {isRightPanelOpen && (
          <aside style={{
            width: 380,
            background: C.sidebarBg,
            borderLeft: `1px solid ${C.border}`,
            display: 'flex',
            flexDirection: 'column',
            flexShrink: 0,
          }}>

            {/* ── SIDEBAR TABS HEADER ── */}
            <div style={{
              display: 'flex',
              borderBottom: `1px solid ${C.border}`,
              height: 52,
              padding: '0 8px',
            }}>
              {['Chat', 'AI', 'People', 'Board'].map((tabName) => {
                const isActive = activeTab === tabName;
                return (
                  <button
                    key={tabName}
                    onClick={() => setActiveTab(tabName)}
                    style={{
                      flex: 1,
                      border: 'none',
                      background: 'transparent',
                      color: isActive ? C.textPrimary : C.textMuted,
                      fontSize: 14,
                      fontWeight: isActive ? 600 : 500,
                      cursor: 'pointer',
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      transition: 'color 150ms',
                    }}
                  >
                    {tabName === 'AI' && <Sparkles size={13} style={{ color: isActive ? C.accent : 'currentColor' }} />}
                    {tabName}

                    {/* Active Indigo Underline Bar */}
                    {isActive && (
                      <div style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 12,
                        right: 12,
                        height: 2.5,
                        background: C.accent,
                        borderRadius: '2px 2px 0 0',
                      }} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* ── TAB CONTENT VIEWS ── */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

              {/* ── 1. CHAT TAB ── */}
              {activeTab === 'Chat' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

                  {/* Messages Feed */}
                  <div style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '16px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#2A3250 transparent',
                  }}>
                    {chatMessages.map((msg, idx) => {
                      const isFirstFromSender = idx === 0 || chatMessages[idx - 1].sender !== msg.sender;
                      return (
                        <div
                          key={msg.id}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: msg.isSelf ? 'flex-end' : 'flex-start',
                            gap: 3,
                            width: '100%',
                            marginTop: isFirstFromSender && idx > 0 ? 6 : 0,
                          }}
                        >
                          {/* Sender name (only for first bubble in a group) */}
                          {!msg.isSelf && isFirstFromSender && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginLeft: 2 }}>
                              <div style={{
                                width: 22, height: 22, borderRadius: '50%',
                                background: `hsl(${msg.sender.charCodeAt(0) * 37 % 360}, 55%, 40%)`,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 10, fontWeight: 700, color: '#fff', flexShrink: 0,
                              }}>
                                {msg.sender[0]}
                              </div>
                              <span style={{ fontSize: 12, color: C.textMuted, fontWeight: 600 }}>
                                {msg.sender}
                              </span>
                            </div>
                          )}

                          {/* Bubble */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'flex-end',
                            gap: 6,
                            justifyContent: msg.isSelf ? 'flex-end' : 'flex-start',
                            width: '100%',
                          }}>
                            <div style={{
                              background: msg.isSelf
                                ? 'linear-gradient(135deg, #4F52B8, #6366F1)'
                                : '#1C2436',
                              color: C.textPrimary,
                              padding: '9px 14px',
                              borderRadius: msg.isSelf ? '18px 4px 18px 18px' : '4px 18px 18px 18px',
                              fontSize: 13.5,
                              display: 'inline-block',
                              maxWidth: '82%',
                              lineHeight: 1.5,
                              boxShadow: msg.isSelf
                                ? '0 2px 12px rgba(99,102,241,0.3)'
                                : '0 2px 8px rgba(0,0,0,0.15)',
                              whiteSpace: 'pre-wrap',
                              overflowWrap: 'break-word',
                              wordBreak: 'normal',
                            }}>
                              {msg.text}
                            </div>
                          </div>

                          {/* Timestamp */}
                          {msg.time && (
                            <span style={{ fontSize: 10.5, color: C.textDim, marginTop: 1, marginLeft: msg.isSelf ? 0 : 4 }}>
                              {msg.time}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {/* Reaction Pills */}
                    {reactions.map((react) => (
                      <div
                        key={react.id}
                        style={{
                          alignSelf: 'center',
                          background: 'rgba(99,102,241,0.08)',
                          border: '1px solid rgba(99,102,241,0.18)',
                          borderRadius: 20,
                          padding: '4px 12px',
                          fontSize: 11.5,
                          color: C.textMuted,
                        }}
                      >
                        {react.text}
                      </div>
                    ))}

                    <div ref={chatEndRef} />
                  </div>

                  {/* Quick Emoji Reactions */}
                  <div style={{
                    display: 'flex', gap: 6, padding: '6px 14px',
                    borderTop: `1px solid ${C.border}`,
                  }}>
                    {['👍', '🔥', '💡', '👏', '❓'].map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => {
                          setReactions((prev) => [
                            ...prev,
                            { id: `r-${Date.now()}`, text: `You reacted ${emoji}` },
                          ]);
                        }}
                        style={{
                          background: 'rgba(255,255,255,0.04)', border: `1px solid ${C.border}`,
                          borderRadius: 8, padding: '4px 8px', fontSize: 15, cursor: 'pointer',
                          transition: 'all 120ms',
                        }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>

                  {/* Chat Input Bar */}
                  <div style={{
                    padding: '10px 12px',
                    borderTop: `1px solid ${C.border}`,
                    background: C.sidebarBg,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}>
                    {/* Input Field */}
                    <input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                      placeholder="Message the room..."
                      style={{
                        flex: 1,
                        background: '#1A2133',
                        border: `1px solid ${C.border}`,
                        borderRadius: 20,
                        padding: '9px 16px',
                        fontSize: 13,
                        color: C.textPrimary,
                        outline: 'none',
                        transition: 'border-color 150ms',
                      }}
                      onFocus={(e) => e.target.style.borderColor = C.accent}
                      onBlur={(e) => e.target.style.borderColor = 'rgba(255,255,255,0.08)'}
                    />

                    {/* Send Button */}
                    <button
                      onClick={handleSendChat}
                      disabled={!chatInput.trim()}
                      style={{
                        width: 38, height: 38,
                        borderRadius: '50%',
                        background: chatInput.trim() ? C.accent : '#1C2336',
                        border: 'none', color: '#FFFFFF',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: chatInput.trim() ? 'pointer' : 'default',
                        boxShadow: chatInput.trim() ? '0 2px 10px rgba(99,102,241,0.4)' : 'none',
                        transition: 'all 200ms',
                        flexShrink: 0,
                      }}
                    >
                      <Send size={14} style={{ transform: 'translateX(1px)' }} />
                    </button>
                  </div>
                </div>
              )}

              {/* ── 2. AI STUDY PARTNER TAB ── */}
              {activeTab === 'AI' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

                  {/* AI Header */}
                  <div style={{
                    padding: '12px 16px',
                    borderBottom: `1px solid ${C.border}`,
                    display: 'flex', alignItems: 'center', gap: 10,
                    background: 'linear-gradient(135deg, rgba(99,102,241,0.08), rgba(99,102,241,0.02))',
                  }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%',
                      background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: '0 0 16px rgba(99,102,241,0.4)',
                      flexShrink: 0,
                    }}>
                      <BrainCircuit size={18} color="#fff" />
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary }}>AI Study Partner</div>
                      <div style={{ fontSize: 11, color: C.success, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: C.success, display: 'inline-block' }} />
                        Online — Powered by RAG
                      </div>
                    </div>
                  </div>

                  {/* Messages */}
                  <div style={{
                    flex: 1, overflowY: 'auto',
                    padding: '14px 14px',
                    display: 'flex', flexDirection: 'column', gap: 14,
                    scrollbarWidth: 'thin', scrollbarColor: '#2A3250 transparent',
                  }}>
                    {aiMessages.map((msg) => (
                      <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {/* Sender header */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          {msg.sender === 'AI Tutor' ? (
                            <div style={{
                              width: 22, height: 22, borderRadius: '50%',
                              background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                            }}>
                              <Sparkles size={11} color="#fff" />
                            </div>
                          ) : (
                            <div style={{
                              width: 22, height: 22, borderRadius: '50%',
                              background: '#3F4484',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 10, fontWeight: 700, color: '#fff', flexShrink: 0,
                            }}>
                              Y
                            </div>
                          )}
                          <span style={{
                            fontSize: 11.5, fontWeight: 600,
                            color: msg.sender === 'AI Tutor' ? C.accent : C.textMuted,
                          }}>
                            {msg.sender}
                          </span>
                        </div>

                        {/* Bubble */}
                        <div style={{
                          marginLeft: 29,
                          fontSize: 13,
                          color: msg.sender === 'You' ? C.textSecondary : C.textPrimary,
                          lineHeight: 1.6,
                          background: msg.sender === 'You'
                            ? 'rgba(63,68,132,0.5)'
                            : 'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.06))',
                          borderLeft: msg.sender === 'AI Tutor' ? `3px solid ${C.accent}` : 'none',
                          padding: '10px 14px',
                          borderRadius: msg.sender === 'You' ? '4px 14px 14px 14px' : '4px 14px 14px 14px',
                          border: msg.sender === 'AI Tutor' ? `1px solid rgba(99,102,241,0.2)` : '1px solid rgba(255,255,255,0.04)',
                          borderLeftColor: msg.sender === 'AI Tutor' ? C.accent : 'transparent',
                          width: 'fit-content',
                          maxWidth: '88%',
                          whiteSpace: 'pre-wrap',
                          overflowWrap: 'break-word',
                          wordBreak: 'normal',
                        }}>
                          {msg.text}
                        </div>
                      </div>
                    ))}

                    {/* Typing Indicator */}
                    {isAiTyping && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <div style={{
                          width: 22, height: 22, borderRadius: '50%',
                          background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        }}>
                          <Sparkles size={11} color="#fff" />
                        </div>
                        <div style={{
                          marginLeft: 0, background: 'rgba(99,102,241,0.1)',
                          border: `1px solid rgba(99,102,241,0.2)`,
                          borderRadius: 14, padding: '8px 14px',
                          display: 'flex', alignItems: 'center', gap: 4,
                        }}>
                          {[0, 1, 2].map((i) => (
                            <span key={i} style={{
                              width: 6, height: 6, borderRadius: '50%', background: C.accent,
                              display: 'inline-block',
                              animation: `bounce 1.2s ${i * 0.2}s infinite`,
                            }} />
                          ))}
                        </div>
                      </div>
                    )}

                    <div ref={aiEndRef} />
                  </div>

                  {/* Suggestion Chips */}
                  {aiMessages.length <= 2 && (
                    <div style={{
                      padding: '8px 12px',
                      borderTop: `1px solid ${C.border}`,
                      display: 'flex', flexWrap: 'wrap', gap: 6,
                    }}>
                      {AI_SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          onClick={() => handleSendAI(s)}
                          style={{
                            background: C.accentMuted, border: `1px solid rgba(99,102,241,0.3)`,
                            borderRadius: 14, padding: '5px 11px', fontSize: 11.5,
                            color: C.accent, cursor: 'pointer', fontWeight: 500,
                            transition: 'all 150ms',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Input */}
                  <div style={{
                    padding: '10px 12px',
                    borderTop: `1px solid ${C.border}`,
                    display: 'flex', gap: 8, alignItems: 'center',
                  }}>
                    <input
                      value={aiInput}
                      onChange={(e) => setAiInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendAI()}
                      placeholder="Ask AI anything about this topic..."
                      style={{
                        flex: 1, background: '#1A2133',
                        border: `1px solid rgba(99,102,241,0.25)`,
                        borderRadius: 20, padding: '9px 16px', fontSize: 13,
                        color: C.textPrimary, outline: 'none', transition: 'border-color 150ms',
                      }}
                      onFocus={(e) => e.target.style.borderColor = C.accent}
                      onBlur={(e) => e.target.style.borderColor = 'rgba(99,102,241,0.25)'}
                    />
                    <button
                      onClick={() => handleSendAI()}
                      disabled={isAiTyping || !aiInput.trim()}
                      style={{
                        width: 38, height: 38, borderRadius: '50%',
                        background: isAiTyping || !aiInput.trim()
                          ? '#1C2336'
                          : 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                        border: 'none', color: '#fff', display: 'flex',
                        alignItems: 'center', justifyContent: 'center',
                        cursor: isAiTyping || !aiInput.trim() ? 'default' : 'pointer',
                        boxShadow: (!isAiTyping && aiInput.trim()) ? '0 2px 10px rgba(99,102,241,0.4)' : 'none',
                        transition: 'all 200ms', flexShrink: 0,
                      }}
                    >
                      <Send size={14} style={{ transform: 'translateX(1px)' }} />
                    </button>
                  </div>
                </div>
              )}

              {/* ── 3. PEOPLE TAB ── */}
              {activeTab === 'People' && (
                <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {roomMembers.map((member) => {
                    const isSelf = currentUser && member.user_id === currentUser.id;
                    const displayName = isSelf ? 'You' : (member.profiles?.full_name || 'Member');
                    const displayRole = member.role === 'host' ? 'Host' : 'Participant';
                    const initial = (isSelf ? (currentUserProfile?.full_name || 'Y') : (member.profiles?.full_name || 'M')).charAt(0).toUpperCase();
                    return (
                      <div key={member.id || member.user_id} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '10px 14px', background: '#151B2C', borderRadius: 10, border: `1px solid ${C.border}`
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#232C42', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600 }}>
                            {initial}
                          </div>
                          <span style={{ fontSize: 13, fontWeight: 500 }}>{displayName}</span>
                        </div>
                        <span style={{ fontSize: 11, color: C.textMuted, background: 'rgba(255,255,255,0.05)', padding: '2px 8px', borderRadius: 6 }}>
                          {displayRole}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ── 4. BOARD TAB IN SIDEBAR ── */}
              {activeTab === 'Board' && (
                <div style={{ flex: 1, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <span style={{ fontSize: 13, color: C.textMuted }}>
                    Whiteboard is currently active on the main stage. Use drawing tools at the top left of the canvas.
                  </span>
                  <button
                    onClick={() => setActiveTab('Chat')}
                    style={{
                      padding: '8px 14px',
                      background: C.accentMuted,
                      border: `1px solid ${C.accent}`,
                      color: C.textPrimary,
                      borderRadius: 8,
                      fontSize: 12,
                      cursor: 'pointer',
                      alignSelf: 'flex-start',
                    }}
                  >
                    Return to Chat
                  </button>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* ── MEDIA PERMISSION ERROR BANNER ── */}
      {mediaError && (
        <div style={{
          position: 'fixed',
          bottom: 90,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(239, 68, 68, 0.95)',
          color: '#fff',
          padding: '10px 20px',
          borderRadius: 10,
          fontSize: 13,
          fontWeight: 500,
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
        }}>
          <span>{mediaError}</span>
          <button
            onClick={() => setMediaError('')}
            style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}
          >
            ×
          </button>
        </div>
      )}

      {/* ── BOTTOM FLOATING ACTION TOOLBAR ── */}
      <footer style={{
        height: 72,
        background: C.headerBg,
        borderTop: `1px solid ${C.border}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        padding: '0 24px',
        flexShrink: 0,
        zIndex: 20,
      }}>
        {/* 1. Mic Button */}
        <CircularBtn
          icon={isMicOn ? Mic : MicOff}
          active={isMicOn}
          onClick={toggleMic}
          tooltip={isMicOn ? 'Mute Mic' : 'Unmute Mic'}
        />

        {/* 2. Camera Button */}
        <CircularBtn
          icon={isCamOn ? Video : VideoOff}
          active={isCamOn}
          onClick={toggleCam}
          tooltip={isCamOn ? 'Stop Camera' : 'Start Camera'}
        />

        {/* 3. Screen Share Button */}
        <CircularBtn
          icon={Monitor}
          active={isScreenSharing}
          onClick={toggleScreenShare}
          tooltip={isScreenSharing ? 'Stop Sharing' : 'Share Screen'}
        />

        {/* 4. Whiteboard / Board Toggle Button */}
        <CircularBtn
          icon={LayoutGrid}
          active={activeTab === 'Board'}
          onClick={() => setActiveTab(activeTab === 'Board' ? 'Chat' : 'Board')}
          tooltip="Toggle Whiteboard"
        />

        {/* 5. Hand Raise Button */}
        <CircularBtn
          icon={Hand}
          active={isHandRaised}
          onClick={() => setIsHandRaised(!isHandRaised)}
          tooltip="Raise Hand"
        />

        {/* 6. Chat / Sidebar Panel Toggle Button */}
        <CircularBtn
          icon={MessageSquare}
          active={isRightPanelOpen}
          onClick={() => setIsRightPanelOpen(!isRightPanelOpen)}
          tooltip="Toggle Right Panel"
        />

        {/* 7. Leave Button (Filled Red) */}
        <CircularBtn
          icon={LogOut}
          danger
          onClick={handleLeave}
          tooltip="Leave Room"
        />
      </footer>

    </div>
    </>
  );
}
