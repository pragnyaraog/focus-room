"use client";

import React from 'react';
import { Plus, ChevronLeft, ChevronRight, MessageSquare } from 'lucide-react';
import ThreadHistoryItem from './ThreadHistoryItem';

function SkeletonItem({ collapsed = false }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2.5 animate-pulse">
      {collapsed ? (
        <div className="w-8 h-8 rounded-lg bg-[#2A2D33]/60 mx-auto" />
      ) : (
        <>
          <div className="w-3.5 h-3.5 rounded bg-[#2A2D33]/60 shrink-0" />
          <div className="h-3 bg-[#2A2D33]/60 rounded w-3/4 flex-1" />
        </>
      )}
    </div>
  );
}

export default function ThreadHistorySidebar({
  threads = [],
  activeThreadId = '',
  collapsed = false,
  setCollapsed,
  onSelectThread,
  onDeleteThread,
  onNewThread,
  isLoadingThreads = false,
}) {
  // Group threads by date category
  const groups = [
    { label: 'Today', threads: threads.filter((t) => t.dateCategory === 'Today') },
    { label: 'Yesterday', threads: threads.filter((t) => t.dateCategory === 'Yesterday') },
    { label: 'Previous 7 Days', threads: threads.filter((t) => t.dateCategory === 'Previous 7 Days') },
  ];

  return (
    <aside
      className={`border-r border-[#2A2D33] bg-[#1D1D22]/30 flex flex-col h-full shrink-0 transition-all duration-300 select-none ${
        collapsed ? 'w-14' : 'w-[260px]'
      }`}
    >
      {/* Top action: New chat */}
      <div className="p-3 border-b border-[#2A2D33]">
        {collapsed ? (
          <button
            onClick={onNewThread}
            className="flex items-center justify-center h-8 w-8 rounded-lg bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] transition duration-150 mx-auto outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
            title="New Chat"
            aria-label="Create new chat thread"
          >
            <Plus className="h-4.5 w-4.5" />
          </button>
        ) : (
          <button
            onClick={onNewThread}
            className="flex items-center justify-center gap-1.5 w-full py-2 bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] text-xs font-bold rounded-lg transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </button>
        )}
      </div>

      {/* Threads scroll list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-4 scrollbar-none">
        {isLoadingThreads ? (
          <div className="space-y-1">
            <SkeletonItem collapsed={collapsed} />
            <SkeletonItem collapsed={collapsed} />
            <SkeletonItem collapsed={collapsed} />
          </div>
        ) : threads.length === 0 ? (
          !collapsed && (
            <p className="text-[10px] text-[#737171] text-center py-4 font-semibold">
              No threads yet
            </p>
          )
        ) : (
          groups.map((group) => {
            if (group.threads.length === 0) return null;
            return (
              <div key={group.label} className="space-y-1.5">
                {/* Header group label */}
                {!collapsed && (
                  <h4 className="text-[9px] font-bold tracking-wider text-[#737171] uppercase px-3 mb-1 select-none">
                    {group.label}
                  </h4>
                )}

                {/* Sub items list */}
                <div className="space-y-1">
                  {group.threads.map((thread) => (
                    <ThreadHistoryItem
                      key={thread.id}
                      thread={thread}
                      isActive={thread.id === activeThreadId}
                      collapsed={collapsed}
                      onSelect={onSelectThread}
                      onDelete={onDeleteThread}
                    />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom bar collapse toggle */}
      <div className="p-2 border-t border-[#2A2D33] flex items-center justify-center shrink-0">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-lg hover:bg-[#2A2D33]/60 text-[#737171] hover:text-[#FDFDFD] transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
          title={collapsed ? 'Expand history' : 'Collapse history'}
          aria-label={collapsed ? 'Expand history sidebar' : 'Collapse history sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
    </aside>
  );
}
