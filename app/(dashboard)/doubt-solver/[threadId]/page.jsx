"use client";

import React, { use } from 'react';
import DoubtSolverShell from '@/components/doubt-solver/DoubtSolverShell';

export default function DoubtSolverThreadPage({ params }) {
  const resolvedParams = use(params);
  const { threadId } = resolvedParams;

  return (
    <div className="max-w-[1400px] mx-auto px-6 md:px-12 py-5 h-[calc(100vh-100px)] flex flex-col">
      <div className="flex-1 min-h-0">
        <DoubtSolverShell initialThreadId={threadId} />
      </div>
    </div>
  );
}
