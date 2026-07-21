"use client";

import React, { createContext, useContext, useState, useRef, useEffect } from 'react';

const PopoverContext = createContext(null);

export function Popover({ children }) {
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
    <PopoverContext.Provider value={{ open, setOpen }}>
      <div className="relative inline-block text-left" ref={containerRef}>
        {children}
      </div>
    </PopoverContext.Provider>
  );
}

export function PopoverTrigger({ asChild, children, ...props }) {
  const { open, setOpen } = useContext(PopoverContext);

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

export function PopoverContent({ children, className = '', align = 'center' }) {
  const { open, setOpen } = useContext(PopoverContext);

  if (!open) return null;

  // Compute position class based on align
  const alignmentClasses = 
    align === 'left' ? 'left-0' :
    align === 'right' ? 'right-0' :
    'left-1/2 -translate-x-1/2';

  return (
    <div
      className={`absolute bottom-full mb-2 ${alignmentClasses} w-64 rounded-xl bg-[#1D1D22] border border-[#2A2D33] p-4 shadow-xl z-50 animate-in fade-in slide-in-from-bottom-1 duration-150 ${className}`}
      onClick={(e) => e.stopPropagation()} // Keep popover open on interaction
    >
      {children}
    </div>
  );
}
