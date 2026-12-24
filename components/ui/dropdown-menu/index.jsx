"use client";

import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { cn } from "@/lib/utils";

const DropdownContext = createContext(null);

export function DropdownMenu({ children }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  return (
    <DropdownContext.Provider value={{ open, setOpen }}>
      <div className="relative inline-block text-left" ref={containerRef}>
        {children}
      </div>
    </DropdownContext.Provider>
  );
}

export function DropdownMenuTrigger({ asChild, children, className, ...props }) {
  const { open, setOpen } = useContext(DropdownContext);

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(!open);
  };

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children, {
      onClick: handleClick,
      ...props
    });
  }

  return (
    <button onClick={handleClick} type="button" className={className} {...props}>
      {children}
    </button>
  );
}

export function DropdownMenuContent({ children, className = '', align = 'end', sideOffset = 4 }) {
  const { open, setOpen } = useContext(DropdownContext);

  if (!open) return null;

  const alignmentClasses = align === 'start' ? 'left-0' : 'right-0';

  return (
    <div
      className={cn(
        `absolute ${alignmentClasses} mt-1.5 min-w-[12rem] rounded-lg bg-[#1D1D22] border border-[#2A2D33] shadow-xl ring-1 ring-black ring-opacity-5 focus:outline-none z-50 py-1 animate-in fade-in slide-in-from-top-1 duration-150`,
        className
      )}
      style={{ marginTop: `${sideOffset}px` }}
    >
      {children}
    </div>
  );
}

export function DropdownMenuItem({ children, onClick, closeOnClick = true, className = '', destructive = false, inset = false, ...props }) {
  const { setOpen } = useContext(DropdownContext);

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (closeOnClick) setOpen(false);
    onClick?.(e);
  };

  const hoverColor = destructive
    ? 'text-red-400 hover:bg-red-500/10'
    : 'text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]';

  return (
    <button
      onClick={handleClick}
      type="button"
      className={cn(
        `w-full text-left px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-2 ${hoverColor}`,
        inset && 'pl-8',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function DropdownMenuSeparator({ className = '', ...props }) {
  return (
    <div
      className={cn("-mx-1 my-1 h-px bg-[#2A2D33]", className)}
      role="separator"
      {...props}
    />
  );
}

// Passthrough stubs for API compatibility
export function DropdownMenuGroup({ children }) {
  return <>{children}</>;
}

export function DropdownMenuPortal({ children }) {
  return <>{children}</>;
}
