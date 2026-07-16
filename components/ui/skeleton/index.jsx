import React from 'react';

export function Skeleton({ className = '', ...props }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-[#2A2D33]/60 ${className}`}
      {...props}
    />
  );
}

export default Skeleton;
