import React from 'react';
import { aiRecommended, recentlyJoined } from './data/study-rooms-data';
import { Sparkles, History, ArrowRight } from 'lucide-react';

export default function SidebarWidgets() {
  return (
    <div className="space-y-6">
      
      {/* AI Recommended */}
      <div className="bg-surface border border-[#2A2D33] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
          <h3 className="font-heading font-semibold text-ink text-sm">AI Recommended</h3>
        </div>
        <div className="space-y-3">
          {aiRecommended.map(room => (
            <div key={room.id} className="group flex items-center justify-between p-3 rounded-lg border border-[#2A2D33] hover:border-[#8B5CF6]/50 bg-[#0D0F12] transition-colors cursor-pointer">
              <div>
                <p className="text-sm font-medium text-ink group-hover:text-ink">{room.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] text-ink-muted font-mono">{room.subject}</span>
                  <span className="text-[10px] text-[#8B5CF6] font-medium">{room.aiMatch}% Match</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-[#8B5CF6] transition-colors" />
            </div>
          ))}
        </div>
      </div>

      {/* Recently Joined */}
      <div className="bg-surface border border-[#2A2D33] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-ink-secondary" />
          <h3 className="font-heading font-semibold text-ink text-sm">Recently Joined</h3>
        </div>
        <div className="space-y-3">
          {recentlyJoined.map(room => (
            <div key={room.id} className="group flex items-center justify-between p-3 rounded-lg hover:bg-white/[0.02] transition-colors cursor-pointer">
              <div>
                <p className="text-sm font-medium text-ink-secondary group-hover:text-ink">{room.name}</p>
                <p className="text-[10px] text-ink-muted mt-1">{room.lastJoined}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-ink transition-colors opacity-0 group-hover:opacity-100" />
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
