import React from "react";

export default function Logo({ expanded = true, className = "" }) {
  return (
    <div className={`flex items-center gap-2 select-none ${className}`}>
      {/* Rounded-square purple tile with yellow asterisk */}
      <div className="w-7 h-7 rounded-md bg-[#6366F1] flex items-center justify-center flex-shrink-0">
        <svg 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="3.5" 
          strokeLinecap="round" 
          className="w-3.5 h-3.5 text-[#FF8E72]"
        >
          <line x1="12" y1="4" x2="12" y2="20" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="6.34" y1="6.34" x2="17.66" y2="17.66" />
          <line x1="6.34" y1="17.66" x2="17.66" y2="6.34" />
        </svg>
      </div>
      
      {/* Wordmark */}
      {expanded && (
        <span className="font-bold text-[18px] tracking-tight text-white font-sans">
          studyroom
        </span>
      )}
    </div>
  );
}

