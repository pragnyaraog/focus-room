"use client";

import React from 'react';

export default function SharedNoteBadge({ collaborators = [] }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
        <span className="text-[10px] font-semibold text-[#22C55E]">Shared</span>
      </div>
      {collaborators.length > 0 && (
        <div className="flex -space-x-1.5 overflow-hidden">
          {collaborators.slice(0, 3).map((collab, index) => (
            <img
              key={index}
              className="inline-block h-4.5 w-4.5 rounded-full ring-1 ring-[#1D1D22] object-cover"
              src={collab.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80'}
              alt={collab.name || 'Collaborator'}
              title={collab.name}
            />
          ))}
          {collaborators.length > 3 && (
            <div className="flex items-center justify-center h-4.5 w-4.5 rounded-full bg-[#2A2D33] ring-1 ring-[#1D1D22] text-[8px] font-bold text-[#9E9B9A]">
              +{collaborators.length - 3}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
