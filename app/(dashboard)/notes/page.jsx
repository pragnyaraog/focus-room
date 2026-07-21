"use client";

import React from 'react';
import NotesShell from '@/components/notes/NotesShell';

export default function NotesPage() {
  return (
    <div className="bg-[#0D0F12] blueprint-grid min-h-full p-4 md:p-6 text-[#FDFDFD]">
      <div className="max-w-[1400px] mx-auto">
        <NotesShell />
      </div>
    </div>
  );
}
