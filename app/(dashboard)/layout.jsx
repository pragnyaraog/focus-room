'use client';

import React from 'react';
import MainLayout from '../../components/layout/MainLayout';

export default function DashboardLayout({ children }) {
  return (
    <MainLayout>
      {children}
    </MainLayout>
  );
}
