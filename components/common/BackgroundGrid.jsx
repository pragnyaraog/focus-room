import React from 'react';

export default function BackgroundGrid({ children }) {
  return (
    <div className="relative min-h-screen bg-[#0D0F12] text-[#FDFDFD] overflow-hidden selection:bg-[#B36357]/30 flex flex-col">
      
      {/* Absolute container for grid layers to keep them fixed in the background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        
        {/* Primary Ash Grid Layer */}
        {/* We use #2A2D33 (Border color) to create a subtle ash-colored grid */}
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(to right, #2A2D33 1px, transparent 1px),
              linear-gradient(to bottom, #2A2D33 1px, transparent 1px)
            `,
            backgroundSize: '32px 32px',
            backgroundPosition: 'center top'
          }}
        />

        {/* 
          Radial Vignette & Illumination
          Softens the intersections and draws focus to the center.
          Darkens edges slightly.
        */}
        <div 
          className="absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse at 50% 0%, rgba(13, 15, 18, 0) 0%, rgba(13, 15, 18, 0.4) 60%, rgba(13, 15, 18, 0.9) 100%)'
          }}
        />
      </div>

      {/* Main Content Wrapper - Ensures all children sit above the grid naturally */}
      <div className="relative z-10 flex-1 flex flex-col w-full h-full">
        {children}
      </div>

    </div>
  );
}
