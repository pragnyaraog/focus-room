'use client';

import React, { useEffect } from 'react';
import { CheckCircle, X } from 'lucide-react';

export default function Toast({ message, open, onClose, duration = 3000 }) {
  useEffect(() => {
    if (open && message) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [open, message, duration, onClose]);

  if (!open || !message) return null;

  return (
    <div
      className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-[#1D1D22] border border-[#B36357]/40 rounded-xl px-4 py-3 shadow-2xl animate-in slide-in-from-bottom duration-300 max-w-sm"
      role="alert"
    >
      <CheckCircle className="h-4 w-4 text-[#B36357] shrink-0" />
      <p className="text-xs font-semibold text-[#FDFDFD]">{message}</p>
      <button
        onClick={onClose}
        className="p-1 rounded-full text-[#737171] hover:text-[#FDFDFD] hover:bg-[#2A2D33]/40 transition ml-2 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        aria-label="Close notification"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
