"use client"

import React, {
  useRef, useEffect, useCallback, useState, forwardRef, useImperativeHandle
} from "react"

const getBackground = (background) => {
  switch (background) {
    case "graph":
      return {
        backgroundImage: `
          linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px),
          linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px)
        `,
        backgroundSize: "16px 16px, 16px 16px, 64px 64px, 64px 64px",
      }
    case "dot":
      return {
        backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.22) 1.5px, transparent 1.5px)",
        backgroundSize: "20px 20px",
      }
    default:
      return {}
  }
}

const WhiteboardCanvas = forwardRef(function WhiteboardCanvas(
  { activeTool, activeColor, strokeWidth, opacity, zoom, background },
  ref
) {
  const canvasRef = useRef(null)
  const ctxRef = useRef(null)
  const isDrawing = useRef(false)
  const startPos = useRef(null)
  const snapshotRef = useRef(null) // snapshot before shape drag starts
  const undoStack = useRef([])
  const redoStack = useRef([])

  // ─── Use refs for tool state so event handlers never go stale ───────────────
  const activeToolRef = useRef(activeTool)
  const activeColorRef = useRef(activeColor)
  const strokeWidthRef = useRef(strokeWidth)
  const opacityRef = useRef(opacity)

  useEffect(() => { activeToolRef.current = activeTool }, [activeTool])
  useEffect(() => { activeColorRef.current = activeColor }, [activeColor])
  useEffect(() => { strokeWidthRef.current = strokeWidth }, [strokeWidth])
  useEffect(() => { opacityRef.current = opacity }, [opacity])
  // ─────────────────────────────────────────────────────────────────────────────

  const [textInput, setTextInput] = useState(null)
  const [textValue, setTextValue] = useState("")
  const isPanning = useRef(false)
  const panStart = useRef(null)
  const panOffset = useRef({ x: 0, y: 0 })
  const [, forceRender] = useState(0)

  // Init canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctxRef.current = ctx

    const resize = () => {
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.putImageData(img, 0, 0)
    }
    canvas.width = canvas.offsetWidth
    canvas.height = canvas.offsetHeight
    window.addEventListener("resize", resize)
    return () => window.removeEventListener("resize", resize)
  }, [])

  const getPos = (e) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0
    const clientY = e.clientY ?? e.touches?.[0]?.clientY ?? 0
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    }
  }

  const applySettings = (ctx) => {
    const tool = activeToolRef.current
    const color = activeColorRef.current
    const alpha = tool === "highlighter" ? 0.35 : opacityRef.current
    const width = tool === "eraser" ? strokeWidthRef.current * 5
      : tool === "highlighter" ? strokeWidthRef.current * 4
      : strokeWidthRef.current

    ctx.globalAlpha = alpha
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = width
    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over"
  }

  const saveUndo = () => {
    const canvas = canvasRef.current
    const ctx = ctxRef.current
    if (!canvas || !ctx) return
    undoStack.current = [...undoStack.current.slice(-49), ctx.getImageData(0, 0, canvas.width, canvas.height)]
    redoStack.current = []
  }

  const onPointerDown = useCallback((e) => {
    e.preventDefault()
    const ctx = ctxRef.current
    if (!ctx) return
    const tool = activeToolRef.current

    if (tool === "hand") {
      isPanning.current = true
      panStart.current = {
        x: e.clientX - panOffset.current.x,
        y: e.clientY - panOffset.current.y,
      }
      return
    }

    if (tool === "text") {
      const canvas = canvasRef.current
      const rect = canvas.getBoundingClientRect()
      setTextInput({ x: e.clientX - rect.left, y: e.clientY - rect.top })
      setTextValue("")
      return
    }

    saveUndo()
    isDrawing.current = true
    const pos = getPos(e)
    startPos.current = pos

    // Snapshot for shape preview
    const SHAPE_TOOLS = ["line", "arrow", "rectangle", "circle", "triangle", "diamond", "pentagon", "hexagon", "star"]
    if (SHAPE_TOOLS.includes(tool)) {
      const canvas = canvasRef.current
      snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height)
    }

    if (["pencil", "pen", "highlighter", "eraser"].includes(tool)) {
      applySettings(ctx)
      ctx.beginPath()
      ctx.moveTo(pos.x, pos.y)
    }
  }, [])

  const onPointerMove = useCallback((e) => {
    e.preventDefault()
    const ctx = ctxRef.current
    if (!ctx) return
    const tool = activeToolRef.current

    if (isPanning.current && tool === "hand") {
      panOffset.current = {
        x: e.clientX - panStart.current.x,
        y: e.clientY - panStart.current.y,
      }
      forceRender(n => n + 1)
      return
    }

    if (!isDrawing.current) return
    const pos = getPos(e)

    if (["pencil", "pen", "highlighter", "eraser"].includes(tool)) {
      applySettings(ctx)
      ctx.lineTo(pos.x, pos.y)
      ctx.stroke()
      return
    }

    // Shape preview: restore snapshot then draw shape
    const SHAPE_TOOLS = ["line", "arrow", "rectangle", "circle", "triangle", "diamond", "pentagon", "hexagon", "star"]
    if (SHAPE_TOOLS.includes(tool) && snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0)
      applySettings(ctx)
      const sp = startPos.current
      const ex = pos.x, ey = pos.y
      const cx = (sp.x + ex) / 2, cy = (sp.y + ey) / 2
      const rx = Math.abs(ex - sp.x) / 2, ry = Math.abs(ey - sp.y) / 2
      const r = Math.min(rx, ry)

      ctx.beginPath()
      if (tool === "line") {
        ctx.moveTo(sp.x, sp.y); ctx.lineTo(ex, ey); ctx.stroke()
      } else if (tool === "arrow") {
        const angle = Math.atan2(ey - sp.y, ex - sp.x)
        const headLen = Math.max(12, Math.sqrt((ex-sp.x)**2+(ey-sp.y)**2) * 0.2)
        ctx.moveTo(sp.x, sp.y); ctx.lineTo(ex, ey); ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(ex, ey)
        ctx.lineTo(ex - headLen * Math.cos(angle - Math.PI/6), ey - headLen * Math.sin(angle - Math.PI/6))
        ctx.moveTo(ex, ey)
        ctx.lineTo(ex - headLen * Math.cos(angle + Math.PI/6), ey - headLen * Math.sin(angle + Math.PI/6))
        ctx.stroke()
      } else if (tool === "rectangle") {
        ctx.strokeRect(sp.x, sp.y, ex - sp.x, ey - sp.y)
      } else if (tool === "circle") {
        ctx.ellipse(cx, cy, Math.max(rx,1), Math.max(ry,1), 0, 0, Math.PI*2); ctx.stroke()
      } else if (tool === "triangle") {
        ctx.moveTo(cx, sp.y); ctx.lineTo(ex, ey); ctx.lineTo(sp.x, ey); ctx.closePath(); ctx.stroke()
      } else if (tool === "diamond") {
        ctx.moveTo(cx, sp.y); ctx.lineTo(ex, cy); ctx.lineTo(cx, ey); ctx.lineTo(sp.x, cy); ctx.closePath(); ctx.stroke()
      } else if (tool === "pentagon") {
        for (let i = 0; i < 5; i++) {
          const a = (Math.PI * 2 * i / 5) - Math.PI / 2
          i === 0 ? ctx.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
                  : ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
        }
        ctx.closePath(); ctx.stroke()
      } else if (tool === "hexagon") {
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i / 6) - Math.PI / 6
          i === 0 ? ctx.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
                  : ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
        }
        ctx.closePath(); ctx.stroke()
      } else if (tool === "star") {
        const outerR = r, innerR = r * 0.4
        for (let i = 0; i < 10; i++) {
          const a = (Math.PI * 2 * i / 10) - Math.PI / 2
          const rad = i % 2 === 0 ? outerR : innerR
          i === 0 ? ctx.moveTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a))
                  : ctx.lineTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a))
        }
        ctx.closePath(); ctx.stroke()
      }
    }
  }, [])

  const onPointerUp = useCallback((e) => {
    isPanning.current = false
    if (!isDrawing.current) return
    isDrawing.current = false
    const ctx = ctxRef.current
    snapshotRef.current = null
    ctx.globalCompositeOperation = "source-over"
    ctx.globalAlpha = 1
    ctx.beginPath()
  }, [])

  // Commit text to canvas
  const commitText = useCallback(() => {
    if (!textInput) return
    const trimmed = textValue.trim()
    if (!trimmed) { setTextInput(null); return }
    const ctx = ctxRef.current
    const canvas = canvasRef.current
    saveUndo()
    ctx.font = `${strokeWidthRef.current * 5 + 12}px sans-serif`
    ctx.fillStyle = activeColorRef.current
    ctx.globalAlpha = opacityRef.current
    ctx.globalCompositeOperation = "source-over"
    ctx.fillText(trimmed, textInput.x, textInput.y)
    ctx.globalAlpha = 1
    setTextInput(null)
    setTextValue("")
  }, [textInput, textValue])

  // Export PNG
  const exportPNG = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const link = document.createElement("a")
    link.download = `whiteboard-${Date.now()}.png`
    link.href = canvas.toDataURL("image/png")
    link.click()
  }, [])

  // Expose API via ref
  useImperativeHandle(ref, () => ({
    undo: () => {
      if (!undoStack.current.length) return
      const canvas = canvasRef.current
      const ctx = ctxRef.current
      redoStack.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height))
      ctx.putImageData(undoStack.current.pop(), 0, 0)
    },
    redo: () => {
      if (!redoStack.current.length) return
      const canvas = canvasRef.current
      const ctx = ctxRef.current
      undoStack.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height))
      ctx.putImageData(redoStack.current.pop(), 0, 0)
    },
    clear: () => {
      const canvas = canvasRef.current
      const ctx = ctxRef.current
      saveUndo()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    },
    exportPNG,
  }), [exportPNG])

  const cursorMap = {
    hand: "grab", pencil: "crosshair", pen: "crosshair",
    highlighter: "crosshair", eraser: "cell",
    line: "crosshair", arrow: "crosshair",
    rectangle: "crosshair", circle: "crosshair",
    triangle: "crosshair", diamond: "crosshair",
    pentagon: "crosshair", hexagon: "crosshair", star: "crosshair",
    text: "text", sticky: "default",
  }

  const bgStyle = getBackground(background)

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#10131A]" style={bgStyle}>
      {/* Zoom/pan transform layer */}
      <div
        className="absolute inset-0"
        style={{
          transform: `translate(${panOffset.current.x}px, ${panOffset.current.y}px) scale(${zoom / 100})`,
          transformOrigin: "0 0",
        }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full"
          style={{ cursor: cursorMap[activeTool] ?? "crosshair", touchAction: "none" }}
          onMouseDown={onPointerDown}
          onMouseMove={onPointerMove}
          onMouseUp={onPointerUp}
          onMouseLeave={onPointerUp}
          onTouchStart={onPointerDown}
          onTouchMove={onPointerMove}
          onTouchEnd={onPointerUp}
        />
      </div>

      {/* Floating text input */}
      {textInput && (
        <input
          autoFocus
          value={textValue}
          onChange={e => setTextValue(e.target.value)}
          onBlur={commitText}
          onKeyDown={e => {
            if (e.key === "Enter") commitText()
            if (e.key === "Escape") setTextInput(null)
          }}
          className="absolute bg-transparent border-b-2 border-dashed outline-none px-1"
          style={{
            left: textInput.x,
            top: textInput.y - 24,
            fontSize: `${strokeWidthRef.current * 5 + 12}px`,
            color: activeColorRef.current,
            borderColor: activeColorRef.current,
            minWidth: 140,
          }}
          placeholder="Type here…"
        />
      )}
    </div>
  )
})

export default WhiteboardCanvas
