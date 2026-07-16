import React from 'react';
import { Plus, Settings2 } from 'lucide-react';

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

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1.5">Room Name</label>
          <input 
            type="text" 
            className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-sm text-ink placeholder-ink-muted focus:border-accent focus:outline-none transition-colors"
            placeholder="e.g., Late Night Calculus"
          />
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">Subject</label>
            <select className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none transition-colors appearance-none">
              <option>Mathematics</option>
              <option>Physics</option>
              <option>Chemistry</option>
              <option>Computer Science</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">Max Participants</label>
            <select className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none transition-colors appearance-none">
              <option>2</option>
              <option>4</option>
              <option>10</option>
              <option>Unlimited</option>
            </select>
          </div>
        </div>

        <button className="w-full py-2.5 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-colors mt-2 shadow-lg shadow-accent/20">
          Create Room
        </button>
      </div>
    </div>
  );
}
