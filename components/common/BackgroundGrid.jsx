import React from 'react';

export default function BackgroundGrid({ children }) {
  return (
    <div className="relative isolate min-h-screen bg-[#0D0F12] text-[#FDFDFD] selection:bg-[#B36357]/30 flex flex-col">
      <div aria-hidden="true" className="shared-grid-background z-0" />
      <div className="relative z-10 flex-1 flex flex-col w-full min-h-screen">
        {children}
      </div>

    </div>
  );
}
