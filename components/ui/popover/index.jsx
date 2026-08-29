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
      <div className="relative inline-block" ref={containerRef}>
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
  const { open } = useContext(PopoverContext);

  if (!open) return null;

  // Support both naming conventions: 'left'/'start', 'right'/'end', 'center'
  const alignmentClasses =
    (align === 'left' || align === 'start') ? 'left-0' :
    (align === 'right' || align === 'end') ? 'right-0' :
    'left-1/2 -translate-x-1/2';

  return (
    <div
      className={`absolute top-full mt-2 z-50 min-w-[200px] ${alignmentClasses} rounded-xl border border-white/10 bg-[#1D1D22] p-4 shadow-xl animate-in fade-in slide-in-from-bottom-1 duration-150 ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}

export default Popover;
