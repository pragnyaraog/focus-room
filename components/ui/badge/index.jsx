import React from 'react';

export function Badge({ 
  className = '', 
  variant = 'default', 
  children, 
  ...props 
}) {
  const baseStyles = 'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors focus:outline-none focus:ring-1 focus:ring-[#D98372]';
  
  const variants = {
    default: 'border-transparent bg-[#D98372] text-white',
    secondary: 'border-transparent bg-[#181F32] text-[#F8FAFC] border border-white/[0.08]',
    outline: 'border-white/[0.08] text-[#F8FAFC] bg-transparent',
    accentLight: 'border-[#D98372]/20 bg-[#D98372]/10 text-[#D98372]',
    green: 'border-[#10B981]/20 bg-[#10B981]/10 text-[#10B981]',
    warning: 'border-[#FBBF24]/20 bg-[#FBBF24]/10 text-[#FBBF24]',
    destructive: 'border-red-500/20 bg-red-500/10 text-red-400',
    muted: 'border-white/[0.06] bg-[#121826] text-[#94A3B8]',
  };

  const variantClass = variants[variant] || variants.default;

  return (
    <div
      className={`${baseStyles} ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export default Badge;
