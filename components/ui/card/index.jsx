import React from 'react';

export function Card({ className = '', children, hoverable = true, ...props }) {
  const hoverClass = hoverable 
    ? 'hover:bg-[#25252b] hover:border-[#383b42] transition-all duration-150 ease-in-out' 
    : '';
  return (
    <div
      className={`rounded-[13px] border border-[#2A2D33] bg-[#1D1D22] text-[#FDFDFD] shadow-sm ${hoverClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className = '', children, ...props }) {
  return (
    <div
      className={`flex flex-col space-y-1.5 p-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className = '', children, ...props }) {
  return (
    <h3
      className={`text-sm font-semibold tracking-tight text-[#FDFDFD] ${className}`}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({ className = '', children, ...props }) {
  return (
    <p
      className={`text-xs text-[#9E9B9A] ${className}`}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({ className = '', children, ...props }) {
  return (
    <div className={`p-5 pt-0 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className = '', children, ...props }) {
  return (
    <div
      className={`flex items-center p-5 pt-0 border-t border-[#2A2D33]/40 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
