"use client"

import React, { useState, useRef, useEffect } from "react"
import { Send, X, Smile } from "lucide-react"

const INITIAL_MESSAGES = [
  { id: 1, author: "Arjun K.", avatar: "AK", color: "#8B5CF6", text: "Can you draw the FBD for Problem 4?", time: "2m ago", reactions: ["👍"] },
  { id: 2, author: "Meera P.", avatar: "MP", color: "#10B981", text: "I added the torque diagram at top right", time: "1m ago", reactions: [] },
  { id: 3, author: "You", avatar: "RS", color: "#FF8E72", text: "Got it! Explaining now...", time: "just now", reactions: ["🔥", "👀"] },
]

const EMOJIS = ["👍", "👎", "❤️", "🔥", "👀", "😂", "🤔", "✅"]

export default function ChatPanel({ onClose }) {
  const [messages, setMessages] = useState(INITIAL_MESSAGES)
  const [input, setInput] = useState("")
  const [showEmoji, setShowEmoji] = useState(null)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const sendMessage = () => {
    if (!input.trim()) return
    setMessages(prev => [...prev, {
      id: Date.now(),
      author: "You",
      avatar: "RS",
      color: "#FF8E72",
      text: input.trim(),
      time: "just now",
      reactions: [],
    }])
    setInput("")
  }

  const addReaction = (msgId, emoji) => {
    setMessages(prev => prev.map(m => {
      if (m.id !== msgId) return m
      const has = m.reactions.includes(emoji)
      return { ...m, reactions: has ? m.reactions.filter(r => r !== emoji) : [...m.reactions, emoji] }
    }))
    setShowEmoji(null)
  }

  return (
    <div className="w-[220px] shrink-0 rounded-xl bg-[#141720] border border-white/6 flex flex-col overflow-hidden h-[400px]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/6 shrink-0">
        <span className="text-sm font-semibold text-white">Chat</span>
        <button onClick={onClose} className="text-text-body/40 hover:text-white transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-2">
        {messages.map(msg => (
          <div key={msg.id} className="group relative">
            <div className={`flex gap-2 ${msg.author === "You" ? "flex-row-reverse" : ""}`}>
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 mt-0.5"
                style={{ backgroundColor: msg.color + "30", border: `1px solid ${msg.color}50`, color: msg.color }}
              >
                {msg.avatar}
              </div>
              <div className={`flex flex-col gap-0.5 max-w-[140px] ${msg.author === "You" ? "items-end" : ""}`}>
                <span className="text-[9px] text-text-body/40">{msg.author} · {msg.time}</span>
                <div
                  className="rounded-xl px-2.5 py-1.5 text-[11px] text-white leading-relaxed"
                  style={{ backgroundColor: msg.author === "You" ? msg.color + "25" : "rgba(255,255,255,0.06)" }}
                >
                  {msg.text}
                </div>
                {msg.reactions.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {msg.reactions.map(r => (
                      <span key={r} className="text-xs bg-white/8 rounded-full px-1.5 py-0.5">{r}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {/* Reaction button */}
            <button
              onClick={() => setShowEmoji(showEmoji === msg.id ? null : msg.id)}
              className="absolute -right-1 top-4 opacity-0 group-hover:opacity-100 transition-opacity w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px]"
            >
              <Smile className="w-3 h-3 text-text-body/60" />
            </button>
            {showEmoji === msg.id && (
              <div className="absolute right-4 top-2 z-50 bg-[#1A1F2E] border border-white/10 rounded-xl p-1.5 flex flex-wrap gap-1 w-[120px] shadow-2xl">
                {EMOJIS.map(e => (
                  <button key={e} onClick={() => addReaction(msg.id, e)} className="text-sm hover:scale-125 transition-transform">
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-white/6 p-2 shrink-0 flex gap-1.5">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") sendMessage() }}
          placeholder="Message…"
          className="flex-1 bg-white/5 border border-white/8 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-text-body/30 outline-none focus:border-[#FF8E72]/50 transition-colors"
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim()}
          className="w-7 h-7 rounded-lg bg-[#FF8E72] disabled:opacity-40 flex items-center justify-center transition-all hover:bg-[#FF7A5C]"
        >
          <Send className="w-3 h-3 text-black" />
        </button>
      </div>
    </div>
  )
}
