import React from 'react'

export function Separator({ className = '', orientation = 'horizontal', ...props }) {
  return (
    <div
      role="separator"
      className={`
        shrink-0 bg-white/10
        ${orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px'}
        ${className}
      `}
      {...props}
    />
  )
}

export default Separator
