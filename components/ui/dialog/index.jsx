"use client";
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function Dialog({ open, onOpenChange, children }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-150"
        onClick={() => onOpenChange?.(false)}
      />
      {/* Modal Content container */}
      <div className="relative z-[100] w-full max-w-md p-6 bg-[#1D1D22] border border-[#2A2D33] rounded-[13px] shadow-xl animate-in fade-in zoom-in-95 duration-150">
        {/* Absolute Close button */}
        <button 
          onClick={() => onOpenChange?.(false)}
          className="absolute top-4 right-4 p-1 rounded-full text-[#737171] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/40 transition-colors"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function DialogContent({ children, className = '' }) {
  return <div className={`mt-2 ${className}`}>{children}</div>;
}

export function DialogHeader({ children, className = '' }) {
  return (
    <div className={`flex flex-col space-y-1.5 text-left mb-4 pr-6 ${className}`}>
      {children}
    </div>
  );
}

export function DialogTitle({ children, className = '' }) {
  return (
    <h2 className={`text-base font-semibold text-[#FDFDFD] tracking-tight ${className}`}>
      {children}
    </h2>
  );
}

export function DialogDescription({ children, className = '' }) {
  return (
    <p className={`text-xs text-[#9E9B9A] leading-relaxed ${className}`}>
      {children}
    </p>
  );
}

export function DialogFooter({ children, className = '' }) {
  return (
    <div className={`flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 gap-2 mt-6 ${className}`}>
      {children}
    </div>
  );
}
