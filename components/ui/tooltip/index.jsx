import React from 'react';

export function TooltipProvider({ children }) {
  return <>{children}</>;
}

export function Tooltip({ children, delayDuration = 100 }) {
  return (
    <div className="relative inline-block group">
      {children}
    </div>
  );
}

export function TooltipTrigger({ asChild, children, ...props }) {
  // Direct render for custom CSS absolute positioning
  return (
    <div className="cursor-pointer" {...props}>
      {children}
    </div>
  );
}

export function TooltipContent({ children, className = '', side = "top" }) {
  // Pure CSS hover-activated absolute positioning styles
  const sideClasses = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  const selectedSide = sideClasses[side] || sideClasses.top;

  return (
    <div 
      className={`absolute ${selectedSide} px-2 py-1 bg-[#1D1D22] border border-[#2A2D33] text-[#FDFDFD] text-[10px] font-medium rounded-md whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-all duration-150 z-50 shadow-md ${className}`}
    >
      {children}
      {/* Tooltip arrow */}
      <div 
        className={`absolute border-4 border-transparent ${
          side === "top" ? "top-full left-1/2 -translate-x-1/2 -mt-[1px] border-t-[#2A2D33]" :
          side === "bottom" ? "bottom-full left-1/2 -translate-x-1/2 -mb-[1px] border-b-[#2A2D33]" :
          side === "left" ? "left-full top-1/2 -translate-y-1/2 -ml-[1px] border-l-[#2A2D33]" :
          "right-full top-1/2 -translate-y-1/2 -mr-[1px] border-r-[#2A2D33]"
        }`}
      />
    </div>
  );
}
