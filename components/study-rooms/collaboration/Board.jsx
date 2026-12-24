'use client';

import { useEffect, useRef, useState } from 'react';

const dimensions = [1000, 560];

export function draw(context, stroke) {
  if (stroke.hidden || !stroke.points.length) return;
  const [width, height] = dimensions;
  context.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over';
  context.strokeStyle = stroke.color;
  context.lineWidth = stroke.width;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  const [x, y] = stroke.points[0];
  context.beginPath();
  context.moveTo(x * width, y * height);
  context.lineTo(x * width + 0.01, y * height);
  for (const [px, py] of stroke.points.slice(1)) context.lineTo(px * width, py * height);
  context.stroke();
  context.globalCompositeOperation = 'source-over';
}

export default function Board({ board, userId, canClear, write }) {
  const canvas = useRef(null);
  const draft = useRef(null);
  const [color, setColor] = useState('#e48e7d');
  const [width, setWidth] = useState(4);
  const [erase, setErase] = useState(false);
  const [busy, setBusy] = useState(false);

  function repaint() {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, ...dimensions);
    for (const stroke of board?.strokes || []) draw(context, stroke);
    if (draft.current) draw(context, draft.current);
  }

  useEffect(repaint, [board]); // eslint-disable-line react-hooks/exhaustive-deps

  function sample(event) {
    const bounds = canvas.current.getBoundingClientRect();
    const clamp = (value) => Number(Math.min(1, Math.max(0, value)).toFixed(4));
    return [clamp((event.clientX - bounds.x) / bounds.width), clamp((event.clientY - bounds.y) / bounds.height)];
  }

  async function apply(action, id, stroke = null) {
    if (busy || !board) return;
    setBusy(true);
    try {
      await write('focusroom_room_board', { p_action: action, p_id: id, p_stroke: stroke });
    } finally {
      setBusy(false);
    }
  }

  const own = (board?.strokes || []).filter(({ author }) => author === userId);
  const undo = own.findLast((stroke) => !stroke.hidden);
  const redo = own.findLast((stroke) => stroke.hidden);
  return <section className="rounded-xl border border-white/10 bg-[#161923] p-4">
    <h2 className="mb-3 font-semibold">Whiteboard</h2>
    <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
      <button type="button" aria-pressed={!erase} onClick={() => setErase(false)}>Pen</button>
      <button type="button" aria-pressed={erase} onClick={() => setErase(true)}>Eraser</button>
      <label>Color <input type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label>
      <label>Width <input type="range" min="1" max="16" value={width} onChange={(event) => setWidth(Number(event.target.value))} /></label>
      <button disabled={!undo || busy} onClick={() => void apply('undo', undo.id)}>Undo</button>
      <button disabled={!redo || busy} onClick={() => void apply('redo', redo.id)}>Redo</button>
      {canClear && <button disabled={busy} onClick={() => void apply('clear', null)}>Clear board</button>}
    </div>
    <canvas ref={canvas} width={dimensions[0]} height={dimensions[1]} aria-label="Shared drawing surface"
      className="h-auto w-full touch-none rounded-lg bg-[#0b0e17] ring-1 ring-white/10"
      onPointerDown={(event) => {
        if (busy || !board || draft.current || event.button !== 0) return;
        canvas.current.setPointerCapture(event.pointerId);
        draft.current = { pointer: event.pointerId, color, width, erase, epoch: board.epoch, points: [sample(event)] };
        repaint();
      }}
      onPointerMove={(event) => {
        if (draft.current?.pointer !== event.pointerId || draft.current.points.length >= 160) return;
        draft.current.points.push(sample(event));
        repaint();
      }}
      onPointerUp={(event) => {
        if (draft.current?.pointer !== event.pointerId) return;
        const { pointer, ...stroke } = draft.current;
        draft.current = null;
        repaint();
        void apply('draw', crypto.randomUUID(), stroke);
      }}
      onLostPointerCapture={() => {
        if (draft.current) {
          draft.current = null;
          repaint();
        }
      }}
    />
  </section>;
}
