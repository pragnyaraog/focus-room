import React from 'react';

export function Button({ 
  className = '', 
  variant = 'default', 
  size = 'default', 
  children, 
  ...props 
}) {
  const baseStyles = 'inline-flex items-center justify-center rounded-lg text-xs font-semibold tracking-wide transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D98372] disabled:pointer-events-none disabled:opacity-50';
  
  const variants = {
    default: 'bg-[#D98372] hover:bg-[#c87565] text-white shadow-sm active:scale-[0.98]',
    destructive: 'bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20',
    outline: 'border border-white/[0.08] bg-transparent text-[#F8FAFC] hover:bg-white/[0.04] hover:border-white/[0.15] active:scale-[0.98]',
    secondary: 'bg-[#181F32] hover:bg-[#1e2640] text-[#F8FAFC] border border-white/[0.08] hover:border-white/[0.15] active:scale-[0.98]',
    ghost: 'hover:bg-white/[0.04] text-[#94A3B8] hover:text-[#F8FAFC]',
    link: 'text-[#D98372] underline-offset-4 hover:underline bg-transparent p-0',
  };

  const sizes = {
    default: 'h-9 px-4 py-2',
    sm: 'h-7.5 rounded-md px-3 text-[11px]',
    lg: 'h-11 rounded-lg px-6',
    icon: 'h-8.5 w-8.5 p-0',
  };

  const variantClass = variants[variant] || variants.default;
  const sizeClass = sizes[size] || sizes.default;

  return (
    <button
      className={`${baseStyles} ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export default Button;
