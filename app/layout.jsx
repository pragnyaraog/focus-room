import React from 'react';
import './globals.css';
import BackgroundGrid from '@/components/common/BackgroundGrid';

export const metadata = {
  title: 'AI Study Room',
  description: 'Scalable Next.js 15 + Supabase study room for collaborative learning',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-[#0D0F12] text-[#FDFDFD] antialiased min-h-screen">
        <BackgroundGrid>
          {children}
        </BackgroundGrid>
      </body>
    </html>
  );
}
