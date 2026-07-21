'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import MainLayout from '../../components/layout/MainLayout';

export default function DashboardLayout({ children }) {
  const pathname = usePathname();

  // If inside an active study room (e.g., /study-rooms/room-1), render full screen without dashboard wrappers
  const isFullPageRoom =
    pathname?.startsWith('/study-rooms/') &&
    pathname !== '/study-rooms' &&
    pathname !== '/study-rooms/new';

  if (isFullPageRoom) {
    return <>{children}</>;
  }

  return (
    <MainLayout>
      {children}
    </MainLayout>
  );
}
