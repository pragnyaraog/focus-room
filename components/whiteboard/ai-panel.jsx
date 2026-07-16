"use client"

import React, { useState } from "react"
import { X, Sparkles, FileText, HelpCircle, Brain, Wand2, Loader2 } from "lucide-react"

const AI_ACTIONS = [
  {
    id: "explain",
    icon: Brain,
    label: "Explain Board",
    desc: "AI explains what's on the whiteboard",
    color: "#8B5CF6",
    response: `**Rotational Mechanics Summary**

The board shows:
- **Newton's 2nd Law** applied to rotation: τ = Iα
- Free Body Diagram for a **solid disk** (I = ½MR²)
- Torque calculation for Problem 4

Key insight: The net torque equals the moment of inertia × angular acceleration.`,
  },
  {
    id: "summarize",
    icon: FileText,
    label: "Session Summary",
    desc: "Generate study notes from this session",
    color: "#10B981",
    response: `**Study Session Notes — Rotational Mechanics**

📌 **Topics Covered**
1. Moment of Inertia (solid disk, ring, sphere)
2. Torque and Angular Acceleration
3. Applied problems (Problem 4 FBD)

📝 **Key Formulas**
- τ = Iα
- I_disk = ½MR²
- L = Iω

✅ **Action Items**
- Review Problem 4 step-by-step
- Practice torque problems from Ch. 10`,
  },
  {
    id: "quiz",
    icon: HelpCircle,
    label: "Generate Quiz",
    desc: "Create MCQ quiz from board content",
    color: "#FF8E72",
    response: `**Quick Quiz — Rotational Mechanics**

**Q1.** What is the moment of inertia of a solid disk?
○ MR²  ● ½MR²  ○ ⅔MR²  ○ 2MR²

**Q2.** If τ = 10 Nm and I = 2 kg·m², find α?
○ 2 rad/s²  ○ 12 rad/s²  ● 5 rad/s²  ○ 20 rad/s²

**Q3.** Angular momentum L = ?
● Iω  ○ ½Iω²  ○ mω²r  ○ τ/α`,
  },
  {
    id: "flashcards",
    icon: Wand2,
    label: "Flashcards",
    desc: "Generate revision flashcards",
    color: "#FBBF24",
    response: `**Flashcards Generated**

🃏 **Card 1**
Q: Define Torque
A: τ = r × F = Iα (rotational equivalent of Force)

🃏 **Card 2**
Q: MOI of Solid Disk?
A: I = ½MR²

🃏 **Card 3**
Q: What is Angular Momentum?
A: L = Iω (conserved when no net external torque)

🃏 **Card 4**
Q: Parallel Axis Theorem?
A: I = I_cm + Md²`,
  },
]

export default function AIPanel({ onClose }) {
  const [loading, setLoading] = useState(null)
  const [result, setResult] = useState(null)
  const [activeAction, setActiveAction] = useState(null)

  const runAction = (action) => {
    setLoading(action.id)
    setResult(null)
    setActiveAction(action)
    setTimeout(() => {
      setLoading(null)
      setResult(action.response)
    }, 1800)
  }

  return (
    <div className="w-[250px] shrink-0 rounded-xl bg-[#141720] border border-white/6 flex flex-col overflow-hidden" style={{ maxHeight: "calc(100vh - 120px)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/6 shrink-0">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
          <span className="text-sm font-semibold text-white">AI Assistant</span>
        </div>
        <button onClick={onClose} className="text-text-body/40 hover:text-white transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Actions */}
      <div className="p-2 border-b border-white/6 shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          {AI_ACTIONS.map(action => {
            const Icon = action.icon
            return (
              <button
                key={action.id}
                onClick={() => runAction(action)}
                disabled={!!loading}
                className={`flex flex-col items-start gap-1 p-2.5 rounded-xl border transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 ${
                  activeAction?.id === action.id && !loading
                    ? "border-opacity-60 bg-opacity-20"
                    : "border-white/8 bg-white/4 hover:bg-white/8"
                }`}
                style={activeAction?.id === action.id && !loading ? {
                  borderColor: action.color + "60",
                  backgroundColor: action.color + "15",
                } : {}}
              >
                <Icon className="w-3.5 h-3.5" style={{ color: action.color }} />
                <span className="text-[11px] font-semibold text-white leading-tight">{action.label}</span>
                <span className="text-[9px] text-text-body/40 leading-tight">{action.desc}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Result */}
      <div className="flex-1 overflow-y-auto p-3">
        {loading && (
          <div className="flex flex-col items-center gap-3 py-8">
            <Loader2 className="w-5 h-5 text-[#8B5CF6] animate-spin" />
            <span className="text-xs text-text-body/50">AI is analyzing your board…</span>
          </div>
        )}
        {!loading && result && (
          <div className="text-[11px] text-text-body/80 leading-relaxed whitespace-pre-wrap">
            {result.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
              part.startsWith("**") ? (
                <strong key={i} className="text-white font-semibold">
                  {part.replace(/\*\*/g, "")}
                </strong>
              ) : part
            )}
          </div>
        )}
        {!loading && !result && (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Sparkles className="w-8 h-8 text-[#8B5CF6]/30" />
            <p className="text-xs text-text-body/35">Choose an action above to get AI insights on your whiteboard.</p>
          </div>
        )}
      </div>
    </div>
  )
}
