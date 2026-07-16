import React from 'react';
import { Hash, ArrowRight } from 'lucide-react';

export default function JoinRoomCard() {
  return (
    <div className="bg-surface border border-[#2A2D33] rounded-xl p-5 mb-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-8 h-8 rounded-lg bg-[#2A2D33] flex items-center justify-center text-ink">
          <Hash className="w-4 h-4" />
        </div>
        <div>
          <h3 className="font-heading font-semibold text-ink text-sm">Join by Code</h3>
          <p className="text-xs text-ink-muted">Enter a private room code</p>
        </div>
      </div>

      <div className="flex gap-2">
        <input 
          type="text" 
          className="flex-1 bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-sm text-ink font-mono placeholder-ink-muted focus:border-accent focus:outline-none transition-colors uppercase"
          placeholder="XXXX-XXXX"
        />
        <button className="px-4 py-2 bg-[#2A2D33] hover:bg-[#3A3D43] text-ink text-sm font-medium rounded-lg transition-colors">
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
