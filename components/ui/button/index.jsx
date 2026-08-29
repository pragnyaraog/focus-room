import React from 'react';

export function Button({ 
  className = '', 
  variant = 'default', 
  size = 'default', 
  children, 
  ...props 
}) {
  const baseStyles = 'inline-flex items-center justify-center rounded-lg text-xs font-semibold tracking-wide transition-all duration-300 ease-out-expo focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D98372] disabled:pointer-events-none disabled:opacity-50';
  
  const variants = {
    default: 'bg-gradient-to-r from-[#D98372] to-[#B36357] hover:from-[#E09383] hover:to-[#C67367] text-white shadow-[0_2px_10px_rgba(217,131,114,0.15)] hover:shadow-[0_4px_20px_rgba(217,131,114,0.3)] hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0',
    destructive: 'bg-red-500/10 hover:bg-red-500/25 text-red-400 border border-red-500/20 active:scale-[0.98]',
    outline: 'border border-white/[0.08] bg-transparent text-[#F8FAFC] hover:bg-white/[0.04] hover:border-white/[0.18] hover:shadow-[0_0_15px_rgba(255,255,255,0.03)] hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0',
    secondary: 'bg-[#181F32] hover:bg-[#202942] text-[#F8FAFC] border border-white/[0.08] hover:border-white/[0.18] hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0',
    ghost: 'hover:bg-white/[0.05] text-[#94A3B8] hover:text-[#F8FAFC] active:scale-[0.98]',
    link: 'text-[#D98372] underline-offset-4 hover:underline bg-transparent p-0',
  };

  const sizes = {
    default: 'h-9 px-4 py-2',
    sm: 'h-8 rounded-md px-3 text-[11px]',
    lg: 'h-10 rounded-lg px-6 text-sm',
    icon: 'h-9 w-9 p-0',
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
