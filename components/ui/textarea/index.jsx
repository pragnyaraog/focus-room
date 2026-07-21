import React from 'react'

export function Textarea({ className = '', ...props }) {
  return (
    <textarea
      className={`
        flex min-h-[80px] w-full rounded-md border border-white/10
        bg-[#0D0D0D] px-3 py-2 text-sm text-white
        placeholder:text-white/30
        focus:outline-none focus:ring-1 focus:ring-[#FF8E72]/50 focus:border-[#FF8E72]/40
        disabled:cursor-not-allowed disabled:opacity-50
        resize-none transition-colors duration-150
        ${className}
      `}
      {...props}
    />
  )
}

export default Textarea
