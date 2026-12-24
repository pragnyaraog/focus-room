import React from 'react';
import './globals.css';
import BackgroundGrid from '@/components/common/BackgroundGrid';
import Toaster from '@/components/ui/toast';

export const metadata = {
  title: 'AI FocusRoom',
  description: 'Scalable Next.js 15 + Supabase study room for collaborative learning',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="text-[#FDFDFD] antialiased min-h-screen">
        <BackgroundGrid>
          {children}
          <Toaster />
        </BackgroundGrid>
      </body>
    </html>
  );
}
