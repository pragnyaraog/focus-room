import React from 'react';

export function Progress({ className = '', value = 0, variant = 'default', ...props }) {
  const percentage = Math.min(Math.max(value, 0), 100);
  
  const fills = {
    default: 'bg-[#B36357]',
    violet: 'bg-[#6366F1]',
    green: 'bg-[#22C55E]',
  };

  const fillClass = fills[variant] || fills.default;

  return (
    <div
      className={`relative h-2 w-full overflow-hidden rounded-full bg-[#1D1D22] border border-[#2A2D33]/40 ${className}`}
      {...props}
    >
      <div
        className={`h-full w-full flex-1 transition-all duration-300 ${fillClass}`}
        style={{ transform: `translateX(-${100 - percentage}%)` }}
      />
    </div>
  );
}

export default Progress;
