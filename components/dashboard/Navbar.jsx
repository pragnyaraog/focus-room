import React from "react";
import { Search, Bell, Flame, Menu, Command } from "lucide-react";
import { user, notifications } from "./data/dashboard-data";

export default function Navbar({ onOpenSidebar }) {
  const unread = notifications.filter((n) => n.unread).length;

  return (
    <header className="sticky top-0 z-20 h-14 flex items-center gap-3 px-4 lg:px-6 bg-surface/80 backdrop-blur-md border-b border-line">
      {/* Mobile menu */}
      <button
        onClick={onOpenSidebar}
        className="lg:hidden p-2 -ml-2 rounded-lg text-ink-muted hover:text-ink hover:bg-white/[0.04] transition-colors"
        aria-label="Open navigation"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Search */}
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-dim" />
        <input
          type="text"
          placeholder="Search rooms, notes, subjects…"
          className="w-full h-9 pl-9 pr-12 rounded-lg bg-canvas border border-line text-[13px] text-ink placeholder:text-ink-dim focus:border-accent/50 focus:outline-none transition-colors duration-150"
        />
        <kbd className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center gap-0.5 px-1.5 h-5 rounded border border-line bg-surface text-[10px] font-mono text-ink-dim">
          <Command className="w-3 h-3" />K
        </kbd>
      </div>

      <div className="flex items-center gap-2 ml-auto">
        {/* Streak pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-3 h-9 rounded-lg border border-line bg-card text-[12px] font-medium text-ink-secondary">
          <Flame className="w-4 h-4 text-accent" strokeWidth={2.2} />
          <span className="font-mono text-accent">{user.streak}</span>
          <span className="text-ink-muted">day streak</span>
        </div>

        {/* Notifications */}
        <button
          className="relative p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-white/[0.04] transition-colors"
          aria-label="Notifications"
        >
          <Bell className="w-[18px] h-[18px]" />
          {unread > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent ring-2 ring-surface" />
          )}
        </button>

        {/* Profile */}
        <button
          className="flex items-center gap-2 pl-1 pr-1 sm:pr-2 rounded-lg hover:bg-white/[0.04] transition-colors"
          aria-label="Profile menu"
        >
          <img
            src={user.avatar}
            alt={user.name}
            className="w-8 h-8 rounded-full object-cover border border-line"
          />
        </button>
      </div>
    </header>
  );
}
