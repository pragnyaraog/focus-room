import React from 'react';
import MarketingNavbar from '@/components/landing/MarketingNavbar';
import Footer from '@/components/layout/footer';

export default function MarketingLayout({ children }) {
  return (
    <div className="min-h-screen bg-transparent text-slate-100 flex flex-col justify-between">
      <MarketingNavbar />
      <main className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
