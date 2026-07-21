"use client";

import React from 'react';

// Custom Switch — matches #22C55E "on" state per design system
export function Switch({ checked, onCheckedChange, id, disabled = false }) {
  return (
    <button
      role="switch"
      type="button"
      id={id}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onCheckedChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B36357] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0F12] disabled:cursor-not-allowed disabled:opacity-50
        ${checked ? 'bg-[#22C55E]' : 'bg-[#2A2D33]'}`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition-transform duration-150
          ${checked ? 'translate-x-4' : 'translate-x-0'}`}
      />
    </button>
  );
}

export default Switch;
