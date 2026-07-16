import React from 'react'

export function Input({
  className = '',
  type = 'text',
  ...props
}) {
  return (
    <input
      type={type}
      className={`
        flex h-10 w-full rounded-md border border-white/10
        bg-[#0D0D0D] px-3 py-2 text-sm text-white
        placeholder:text-white/30
        focus:outline-none focus:ring-1 focus:ring-[#FF8E72]/50 focus:border-[#FF8E72]/40
        disabled:cursor-not-allowed disabled:opacity-50
        transition-colors duration-150
        ${className}
      `}
      {...props}
    />
  )
}

export default Input
