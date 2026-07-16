"use client"

import React, { useState } from 'react'

export function Switch({ className = '', checked, onCheckedChange, defaultChecked = false, ...props }) {
  const [internalChecked, setInternalChecked] = useState(defaultChecked)
  const isControlled = checked !== undefined
  const isChecked = isControlled ? checked : internalChecked

  const handleClick = () => {
    if (!isControlled) setInternalChecked(!internalChecked)
    onCheckedChange?.(!isChecked)
  }

  return (
    <button
      role="switch"
      aria-checked={isChecked}
      onClick={handleClick}
      className={`
        inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full
        border-2 border-transparent transition-colors duration-200
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8E72]/50
        disabled:cursor-not-allowed disabled:opacity-50
        ${isChecked ? 'bg-[#FF8E72]' : 'bg-white/10'}
        ${className}
      `}
      {...props}
    >
      <span
        className={`
          pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm
          transition-transform duration-200
          ${isChecked ? 'translate-x-4' : 'translate-x-0'}
        `}
      />
    </button>
  )
}

export default Switch
