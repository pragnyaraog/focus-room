import React from 'react';
import { Plus } from 'lucide-react';
import Link from 'next/link';

export default function CreateRoomCard() {
  return (
    <div className="bg-surface border border-[#2A2D33] rounded-xl p-5 mb-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center text-accent">
          <Plus className="w-4 h-4" />
        </div>
        <div>
          <h3 className="font-heading font-semibold text-ink text-sm">Create Room</h3>
          <p className="text-xs text-ink-muted">Start a new study session</p>
        </div>
      </div>

      <p className="mb-4 text-xs leading-relaxed text-ink-muted">Choose any subject, set the room size and visibility, then invite your study group.</p>
      <Link href="/study-rooms/new" className="flex min-h-10 w-full items-center justify-center rounded-lg bg-accent px-3 py-2.5 text-sm font-medium text-white shadow-lg shadow-accent/20 transition-colors hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Create Room
      </Link>
    </div>
  );
}
