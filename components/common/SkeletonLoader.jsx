import React from 'react';

export default function SkeletonLoader({ className = "", variant = "rectangle" }) {
  const baseClass = "animate-pulse bg-[#1D1D22] border border-[#2A2D33] rounded-[13px]";
  
  if (variant === "circle") {
    return <div className={`animate-pulse bg-[#1D1D22] border border-[#2A2D33] rounded-full ${className}`} />;
  }
  
  if (variant === "text") {
    return <div className={`animate-pulse bg-[#2A2D33]/60 rounded-[6px] h-4 ${className}`} />;
  }
  
  if (variant === "badge") {
    return <div className={`animate-pulse bg-[#1D1D22] border border-[#2A2D33] rounded-full h-7 ${className}`} />;
  }

  return <div className={`${baseClass} ${className}`} />;
}
