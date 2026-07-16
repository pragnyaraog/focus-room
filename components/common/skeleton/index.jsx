import React from 'react';

/**
 * A reusable SkeletonLoader component designed for rich shimmer animations.
 */
export default function SkeletonLoader({ className = "", variant = "rectangle" }) {
  const baseClass = "animate-pulse bg-slate-800/60 rounded-xl border border-slate-750/30";
  
  if (variant === "circle") {
    return <div className={`${baseClass} rounded-full ${className}`} />;
  }
  
  if (variant === "text") {
    return <div className={`animate-pulse bg-slate-850/40 rounded-md h-4 ${className}`} />;
  }

  return <div className={`${baseClass} ${className}`} />;
}
