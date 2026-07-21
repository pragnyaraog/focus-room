"use client";

import React, { useState } from 'react';

export function Switch({ className = '', checked, onCheckedChange, defaultChecked = false, id, disabled = false, ...props }) {
  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  const isControlled = checked !== undefined;
  const isChecked = isControlled ? checked : internalChecked;

  const handleClick = () => {
    if (disabled) return;
    if (!isControlled) setInternalChecked(!internalChecked);
    onCheckedChange?.(!isChecked);
  };

  return (
    <button
      role="switch"
      type="button"
      id={id}
      aria-checked={isChecked}
      disabled={disabled}
      onClick={handleClick}
      className={`
        relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full
        border-2 border-transparent transition-colors duration-200
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8E72]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0F12]
        disabled:cursor-not-allowed disabled:opacity-50
        ${isChecked ? 'bg-[#22C55E]' : 'bg-[#2A2D33]'}
        ${className}
      `}
      {...props}
    >
      <span
        className={`
          pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0
          transition-transform duration-200
          ${isChecked ? 'translate-x-4' : 'translate-x-0'}
        `}
      />
    </button>
  );
}

export default Switch;
