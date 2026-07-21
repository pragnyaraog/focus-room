'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

export const TOOLS = Object.freeze({
  PEN: 'pen',
  PENCIL: 'pencil',
  HIGHLIGHTER: 'highlighter',
  ERASER: 'eraser',
  LINE: 'line',
  RECTANGLE: 'rectangle',
  CIRCLE: 'circle',
  TRIANGLE: 'triangle',
  TEXT: 'text'
});

export const BACKGROUNDS = Object.freeze({
  BLANK: 'blank',
  DOT: 'dot',
  GRID: 'grid'
});

const PEN_COLOR = '#F59E0B'; // Amber - matches styling guideline
const SNAPSHOT_INTERVAL_MS = 15_000;

export function useWhiteboard({ channelRef, participants, myUserId, roomId }) {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const isDrawingRef = useRef(false);

  // Tools & settings states
  const [tool, setTool] = useState(TOOLS.PEN);
  const [backgroundType, setBackgroundType] = useState(BACKGROUNDS.DOT);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);

  // History stack for Undo/Redo
  const [history, setHistory] = useState([]);
  const [redoHistory, setRedoHistory] = useState([]);

  // Drag-and-drop / pasted images loaded on canvas
  const [imagesOnCanvas, setImagesOnCanvas] = useState([]);

  // Remote mouse/canvas pointers
  const [remoteCursors, setRemoteCursors] = useState({});

  const startPointRef = useRef({ x: 0, y: 0 });
  const drawHandlerRegistered = useRef(false);
  const snapshotTimer = useRef(null);

  // Redraw canvas with background grid, shapes, and images
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw Background Patterns
    if (backgroundType === BACKGROUNDS.DOT) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      const gap = 24;
      for (let x = 0; x < canvas.width; x += gap) {
        for (let y = 0; y < canvas.height; y += gap) {
          ctx.beginPath();
          ctx.arc(x, y, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (backgroundType === BACKGROUNDS.GRID) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      const gap = 24;
      ctx.beginPath();
      for (let x = 0; x < canvas.width; x += gap) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
      }
      for (let y = 0; y < canvas.height; y += gap) {
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
      }
      ctx.stroke();
    }

    // 2. Draw placed image objects
    imagesOnCanvas.forEach((imgObj) => {
      try {
        ctx.drawImage(imgObj.element, imgObj.x, imgObj.y, imgObj.w, imgObj.h);
      } catch (err) {
        console.warn('Error rendering image object:', err);
      }
    });

    // 3. Draw current history snapshot
    if (history.length > 0) {
      const lastSnap = history[history.length - 1];
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0);
      };
      img.src = lastSnap;
    }
  }, [backgroundType, history, imagesOnCanvas]);

  // Handle setting Canvas drawing context
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctxRef.current = ctx;
    redrawCanvas();
  }, [redrawCanvas]);

  // Load last snapshot from Supabase DB on startup
  useEffect(() => {
    if (!roomId || !isSupabaseConfigured) return;

    supabase
      .from('whiteboard_snapshots')
      .select('canvas_data')
      .eq('room_id', roomId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.canvas_data) {
          setHistory([data.canvas_data]);
        }
      });
  }, [roomId]);

  // Periodic persistence snapshot save
  const saveSnapshot = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !roomId || !isSupabaseConfigured) return;

    const canvasData = canvas.toDataURL('image/webp', 0.5);
    await supabase.from('whiteboard_snapshots').upsert(
      { room_id: roomId, canvas_data: canvasData, updated_at: new Date().toISOString() },
      { onConflict: 'room_id' }
    );
  }, [roomId]);

  useEffect(() => {
    snapshotTimer.current = setInterval(saveSnapshot, SNAPSHOT_INTERVAL_MS);
    return () => clearInterval(snapshotTimer.current);
  }, [saveSnapshot]);

  // Save whiteboard draw history state for undo
  const saveHistoryState = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    setHistory((prev) => [...prev, dataUrl]);
    setRedoHistory([]); // Reset redo history on new action
  }, []);

  // Undo / Redo Mechanics
  const undo = useCallback(() => {
    if (history.length <= 0) return;
    setHistory((prev) => {
      const next = [...prev];
      const popped = next.pop();
      if (popped) {
        setRedoHistory((r) => [...r, popped]);
      }
      return next;
    });
  }, [history]);

  const redo = useCallback(() => {
    if (redoHistory.length <= 0) return;
    setRedoHistory((prev) => {
      const next = [...prev];
      const popped = next.pop();
      if (popped) {
        setHistory((h) => [...h, popped]);
      }
      return next;
    });
  }, [redoHistory]);

  // Clean canvas action
  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHistory([]);
    setRedoHistory([]);
    setImagesOnCanvas([]);

    channelRef.current?.send({
      type: 'broadcast',
      event: 'whiteboard:draw',
      payload: { type: 'clear', userId: myUserId },
    });

    saveSnapshot();
  }, [channelRef, myUserId, saveSnapshot]);

  // Handle broadcast drawing signaling
  useEffect(() => {
    const channel = channelRef.current;
    if (!channel || !myUserId || drawHandlerRegistered.current) return;
    drawHandlerRegistered.current = true;

    channel.on('broadcast', { event: 'whiteboard:draw' }, ({ payload }) => {
      if (payload.userId === myUserId) return;
      const ctx = ctxRef.current;
      const canvas = canvasRef.current;
      if (!ctx || !canvas) return;

      // Handle clearing signal
      if (payload.type === 'clear') {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHistory([]);
        setRedoHistory([]);
        return;
      }

      // Configure tools settings dynamically
      const isEraser = payload.tool === TOOLS.ERASER;
      ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
      ctx.strokeStyle = payload.tool === TOOLS.HIGHLIGHTER ? 'rgba(245, 158, 11, 0.4)' : PEN_COLOR;
      ctx.lineWidth = isEraser ? 24 : payload.tool === TOOLS.PENCIL ? 1.5 : payload.tool === TOOLS.HIGHLIGHTER ? 12 : 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (payload.type === 'start') {
        ctx.beginPath();
        ctx.moveTo(payload.x, payload.y);
      } else if (payload.type === 'draw') {
        if (payload.tool === TOOLS.LINE || payload.tool === TOOLS.RECTANGLE || payload.tool === TOOLS.CIRCLE || payload.tool === TOOLS.TRIANGLE) {
          // Dynamic shapes rendering logic
          redrawCanvas();
          ctx.beginPath();
          if (payload.tool === TOOLS.LINE) {
            ctx.moveTo(payload.startX, payload.startY);
            ctx.lineTo(payload.x, payload.y);
          } else if (payload.tool === TOOLS.RECTANGLE) {
            ctx.rect(payload.startX, payload.startY, payload.x - payload.startX, payload.y - payload.startY);
          } else if (payload.tool === TOOLS.CIRCLE) {
            const rx = Math.abs(payload.x - payload.startX);
            const ry = Math.abs(payload.y - payload.startY);
            ctx.arc(payload.startX, payload.startY, Math.max(rx, ry), 0, Math.PI * 2);
          } else if (payload.tool === TOOLS.TRIANGLE) {
            ctx.moveTo(payload.startX, payload.startY);
            ctx.lineTo(payload.x, payload.y);
            ctx.lineTo(payload.startX - (payload.x - payload.startX), payload.y);
            ctx.closePath();
          }
          ctx.stroke();
        } else {
          ctx.lineTo(payload.x, payload.y);
          ctx.stroke();
        }
      } else if (payload.type === 'end') {
        ctx.closePath();
        ctx.globalCompositeOperation = 'source-over';
      }
    });

    // Remote cursors
    channel.on('broadcast', { event: 'whiteboard:cursor' }, ({ payload }) => {
      if (payload.userId === myUserId) return;
      setRemoteCursors((prev) => ({
        ...prev,
        [payload.userId]: { x: payload.x, y: payload.y, name: payload.name },
      }));
    });
  }, [channelRef.current, myUserId, redrawCanvas]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup remote cursors
  useEffect(() => {
    const activeIds = new Set(participants.map((p) => p.user_id));
    setRemoteCursors((prev) => {
      const next = {};
      Object.entries(prev).forEach(([uid, cursor]) => {
        if (activeIds.has(uid)) next[uid] = cursor;
      });
      return next;
    });
  }, [participants]);

  // Coordinate scaling logic
  const getPoint = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches?.[0] || e;
    const clientX = touch.clientX;
    const clientY = touch.clientY;

    // Accounts for canvas scaling, zoom, and panning offsets
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: x / zoom - panX, y: y / zoom - panY };
  }, [zoom, panX, panY]);

  // Drawing mouse handlers
  const handleMouseDown = useCallback((e) => {
    e.preventDefault();
    const ctx = ctxRef.current;
    if (!ctx) return;

    isDrawingRef.current = true;
    const pt = getPoint(e);
    startPointRef.current = pt;

    const isEraser = tool === TOOLS.ERASER;
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = tool === TOOLS.HIGHLIGHTER ? 'rgba(245, 158, 11, 0.4)' : PEN_COLOR;
    ctx.lineWidth = isEraser ? 24 : tool === TOOLS.PENCIL ? 1.5 : tool === TOOLS.HIGHLIGHTER ? 12 : 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);

    channelRef.current?.send({
      type: 'broadcast',
      event: 'whiteboard:draw',
      payload: { type: 'start', x: pt.x, y: pt.y, tool, userId: myUserId },
    });
  }, [getPoint, tool, channelRef, myUserId]);

  const handleMouseMove = useCallback((e) => {
    e.preventDefault();
    const pt = getPoint(e);

    // Broadcast cursor position
    const me = participants.find((p) => p.user_id === myUserId);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'whiteboard:cursor',
      payload: { userId: myUserId, name: me?.name || 'Guest', x: pt.x, y: pt.y },
    });

    if (!isDrawingRef.current) return;
    const ctx = ctxRef.current;
    if (!ctx) return;

    if (tool === TOOLS.LINE || tool === TOOLS.RECTANGLE || tool === TOOLS.CIRCLE || tool === TOOLS.TRIANGLE) {
      // Rendering drag guide shapes
      redrawCanvas();
      ctx.beginPath();
      if (tool === TOOLS.LINE) {
        ctx.moveTo(startPointRef.current.x, startPointRef.current.y);
        ctx.lineTo(pt.x, pt.y);
      } else if (tool === TOOLS.RECTANGLE) {
        ctx.rect(startPointRef.current.x, startPointRef.current.y, pt.x - startPointRef.current.x, pt.y - startPointRef.current.y);
      } else if (tool === TOOLS.CIRCLE) {
        const rx = Math.abs(pt.x - startPointRef.current.x);
        const ry = Math.abs(pt.y - startPointRef.current.y);
        ctx.arc(startPointRef.current.x, startPointRef.current.y, Math.max(rx, ry), 0, Math.PI * 2);
      } else if (tool === TOOLS.TRIANGLE) {
        ctx.moveTo(startPointRef.current.x, startPointRef.current.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.lineTo(startPointRef.current.x - (pt.x - startPointRef.current.x), pt.y);
        ctx.closePath();
      }
      ctx.stroke();

      channelRef.current?.send({
        type: 'broadcast',
        event: 'whiteboard:draw',
        payload: {
          type: 'draw',
          x: pt.x,
          y: pt.y,
          startX: startPointRef.current.x,
          startY: startPointRef.current.y,
          tool,
          userId: myUserId
        },
      });
    } else {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();

      channelRef.current?.send({
        type: 'broadcast',
        event: 'whiteboard:draw',
        payload: { type: 'draw', x: pt.x, y: pt.y, tool, userId: myUserId },
      });
    }
  }, [getPoint, tool, channelRef, myUserId, redrawCanvas, participants]);

  const handleMouseUp = useCallback((e) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    isDrawingRef.current = false;
    ctxRef.current?.closePath();
    ctxRef.current && (ctxRef.current.globalCompositeOperation = 'source-over');

    channelRef.current?.send({
      type: 'broadcast',
      event: 'whiteboard:draw',
      payload: { type: 'end', tool, userId: myUserId },
    });

    saveHistoryState();
  }, [tool, channelRef, myUserId, saveHistoryState]);

  // Image Drag-and-Drop / paste imports handler
  const importImageOnCanvas = useCallback((file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        setImagesOnCanvas((prev) => [
          ...prev,
          {
            id: `img_${Date.now()}`,
            element: img,
            x: 100,
            y: 100,
            w: Math.min(img.width, 300),
            h: Math.min(img.height, 200)
          }
        ]);
        setTimeout(saveHistoryState, 100);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }, [saveHistoryState]);

  // Trigger rebuild when background, elements or pan adjustments update
  useEffect(() => {
    redrawCanvas();
  }, [backgroundType, zoom, panX, panY, imagesOnCanvas, redrawCanvas]);

  return {
    canvasRef,
    tool,
    setTool,
    backgroundType,
    setBackgroundType,
    zoom,
    setZoom,
    panX,
    setPanX,
    panY,
    setPanY,
    history,
    redoHistory,
    undo,
    redo,
    remoteCursors,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    clearCanvas,
    importImageOnCanvas,
    BACKGROUNDS,
    TOOLS
  };
}
