"use client"

import React, { useState, useRef, useEffect } from 'react'

export function Popover({ children }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div ref={ref} className="relative inline-block">
      {React.Children.map(children, child =>
        React.isValidElement(child)
          ? React.cloneElement(child, { open, setOpen })
          : child
      )}
    </div>
  )
}

export function PopoverTrigger({ children, open, setOpen, asChild }) {
  const handleClick = () => setOpen?.(!open)
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children, { onClick: handleClick })
  }
  return <button onClick={handleClick}>{children}</button>
}

export function PopoverContent({ children, className = '', open, align = 'center' }) {
  if (!open) return null
  const alignClass = align === 'end' ? 'right-0' : align === 'start' ? 'left-0' : 'left-1/2 -translate-x-1/2'
  return (
    <div className={`
      absolute top-full mt-2 z-50 min-w-[200px]
      rounded-xl border border-white/10 bg-[#12172A] shadow-2xl
      p-2 animate-in fade-in-0 zoom-in-95
      ${alignClass} ${className}
    `}>
      {children}
    </div>
  )
}

export default Popover
