'use client';

import React from 'react';
import VideoTile from './VideoTile';

/**
 * VideoGrid — responsive grid layout for 1–9 participants.
 * Mimics Google Meet / Discord adaptive layout.
 */
export default function VideoGrid({ participants }) {
  const count = participants.length;

  // Determine grid classes based on participant count
  const getGridClasses = () => {
    switch (count) {
      case 1:
        return 'grid-cols-1 grid-rows-1 max-w-4xl mx-auto';
      case 2:
        return 'grid-cols-1 md:grid-cols-2 grid-rows-1';
      case 3:
        return 'grid-cols-1 md:grid-cols-3 grid-rows-1';
      case 4:
        return 'grid-cols-2 grid-rows-2';
      case 5:
      case 6:
        return 'grid-cols-2 md:grid-cols-3 grid-rows-2';
      case 7:
      case 8:
      case 9:
        return 'grid-cols-2 md:grid-cols-3 grid-rows-3';
      default:
        return 'grid-cols-2 md:grid-cols-3';
    }
  };

  return (
    <div className={`grid gap-2 h-full w-full p-2 ${getGridClasses()}`}>
      {participants.map(p => (
        <VideoTile
          key={p.id}
          participant={p}
          isSpotlight={count === 1}
        />
      ))}
    </div>
  );
}
