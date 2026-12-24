"use client"

import React, { useState, useEffect } from 'react'

// Toast store
const toastListeners = []
let toastId = 0

export function toast({ title, description, variant = 'default', duration = 4000 }) {
  const id = ++toastId
  toastListeners.forEach(fn => fn({ id, title, description, variant, duration }))
  return id
}

export function useToast() {
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    const handler = (newToast) => {
      setToasts(prev => [...prev, newToast])
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== newToast.id))
      }, newToast.duration)
    }
    toastListeners.push(handler)
    return () => {
      const idx = toastListeners.indexOf(handler)
      if (idx > -1) toastListeners.splice(idx, 1)
    }
  }, [])

  return { toasts, toast }
}

export function Toaster() {
  const { toasts } = useToast()

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`
            rounded-xl border px-4 py-3 shadow-2xl text-sm
            transition-all duration-300 animate-in slide-in-from-bottom-4
            ${t.variant === 'destructive'
              ? 'border-red-500/20 bg-[#1a0a0a] text-red-400'
              : 'border-[#2A2D33] bg-[#1D1D22] text-white'
            }
          `}
        >
          {t.title && <div className="font-semibold text-white">{t.title}</div>}
          {t.description && <div className="text-white/60 text-xs mt-0.5">{t.description}</div>}
        </div>
      ))}
    </div>
  )
}

export default Toaster
