"use client";

import React, { createContext, useContext, useState, useRef, useEffect } from 'react';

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

export function DropdownMenuTrigger({ asChild, children, ...props }) {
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
    <button onClick={handleClick} type="button" {...props}>
      {children}
    </button>
  );
}

export function DropdownMenuContent({ children, className = '', align = 'right' }) {
  const { open, setOpen } = useContext(DropdownContext);

  if (!open) return null;

  const alignmentClasses = align === 'right' ? 'right-0' : 'left-0';

  return (
    <div
      className={`absolute ${alignmentClasses} mt-1.5 w-44 rounded-lg bg-[#1D1D22] border border-[#2A2D33] shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-50 py-1 animate-in fade-in slide-in-from-top-1 duration-150 ${className}`}
      onClick={() => setOpen(false)}
    >
      {children}
    </div>
  );
}

export function DropdownMenuItem({ children, onClick, className = '', destructive = false, ...props }) {
  const { setOpen } = useContext(DropdownContext);

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(false);
    onClick?.(e);
  };

  const hoverColor = destructive 
    ? 'text-red-400 hover:bg-red-500/10' 
    : 'text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]';

  return (
    <button
      onClick={handleClick}
      type="button"
      className={`w-full text-left px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-2 ${hoverColor} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
