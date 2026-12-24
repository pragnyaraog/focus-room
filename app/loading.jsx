import React from 'react';

export default function RootLoading() {
  return (
    <div className="min-h-screen bg-transparent flex flex-col items-center justify-center">
      <div className="w-10 h-10 border-4 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
    </div>
  );
}
