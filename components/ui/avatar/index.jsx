import React from 'react';

export function Avatar({ className = '', children, ...props }) {
  return (
    <div
      className={`relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#2A2D33] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function AvatarImage({ className = '', src, alt = '', ...props }) {
  return (
    <img
      src={src}
      alt={alt}
      className={`aspect-square h-full w-full object-cover ${className}`}
      {...props}
    />
  );
}

export function AvatarFallback({ className = '', children, ...props }) {
  return (
    <div
      className={`flex h-full w-full items-center justify-center rounded-full bg-[#1D1D22] text-[#9E9B9A] text-xs font-medium ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
