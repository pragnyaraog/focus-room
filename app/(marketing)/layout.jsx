import React from 'react';

export default function MarketingLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#0A0E1A] text-slate-100 flex flex-col justify-between">
      {children}
    </div>
  );
}
