'use client';
import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Video, Brain, HelpCircle, FileText,
  BarChart2, Calendar, Settings, LogOut, Bell, Search,
  Menu, X, BookOpen, Users, ChevronDown
} from 'lucide-react';

const navItems = [
  { name: 'Dashboard',     icon: LayoutDashboard, href: '/dashboard' },
  { name: 'Study Rooms',   icon: Video,            href: '/study-rooms' },
  { name: 'AI Match',      icon: Brain,            href: '/ai-matching' },
  { name: 'Doubt Solver',  icon: HelpCircle,       href: '/doubt-solver' },
  { name: 'Notes',         icon: FileText,         href: '/notes' },
  { name: 'Analytics',     icon: BarChart2,        href: '/analytics' },
  { name: 'Calendar',      icon: Calendar,         href: '/calendar' },
];

const bottomItems = [
  { name: 'Settings', icon: Settings, href: '/settings' },
];

function NavLink({ item, active, onClick }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-150 group
        ${active
          ? 'bg-[#B36357]/10 text-[#B36357]'
          : 'text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]'
        }`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#B36357]' : 'text-[#737171] group-hover:text-[#9E9B9A]'}`} />
      {item.name}
    </Link>
  );
}

export default function MainLayout({ children }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const isActive = (href) => {
    if (href === '/dashboard' && pathname === '/dashboard') return true;
    if (href !== '/dashboard' && pathname?.startsWith(href)) return true;
    return false;
  };

  const isVideoRoom = pathname && pathname.startsWith('/study-rooms/') && pathname !== '/study-rooms/new';

  if (isVideoRoom) {
    return (
      <div className="min-h-screen bg-[#0D0F12] text-[#FDFDFD]">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent text-[#FDFDFD] flex flex-row font-sans antialiased overflow-x-hidden">

      {/* ── Desktop Sidebar ── */}
      <aside className="hidden lg:flex flex-col w-[220px] bg-[#1D1D22] border-r border-[#2A2D33] shrink-0">
        {/* Brand */}
        <div className="h-14 flex items-center gap-2.5 px-5 border-b border-[#2A2D33] shrink-0">
          <div className="w-7 h-7 rounded-lg bg-[#B36357] flex items-center justify-center shadow-sm shadow-[#B36357]/20">
            <BookOpen className="w-3.5 h-3.5 text-white stroke-[2.5]" />
          </div>
          <span className="text-xs font-bold tracking-wide text-[#FDFDFD]">FocusRoom</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(item => (
            <NavLink key={item.name} item={item} active={isActive(item.href)} />
          ))}
        </nav>

        {/* Bottom */}
        <div className="px-3 py-4 border-t border-[#2A2D33] space-y-0.5">
          {bottomItems.map(item => (
            <NavLink key={item.name} item={item} active={isActive(item.href)} />
          ))}

          {/* Profile */}
          <div className="mt-3 pt-3 border-t border-[#2A2D33]">
            <button
              onClick={() => setProfileOpen(v => !v)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors group"
            >
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80"
                alt="Aarav"
                className="w-7 h-7 rounded-full object-cover border border-[#2A2D33]"
              />
              <div className="flex-1 min-w-0 text-left">
                <p className="text-[11px] font-semibold text-[#FDFDFD] truncate">Aarav Mehta</p>
                <p className="text-[9px] text-[#737171] truncate">aarav@studyroom.ai</p>
              </div>
              <ChevronDown className={`w-3 h-3 text-[#737171] transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
            </button>
            {profileOpen && (
              <div className="mt-1 mx-1 bg-[#1D1D22] border border-[#2A2D33] rounded-lg overflow-hidden">
                <a href="/logout" onClick={e => e.preventDefault()}
                  className="flex items-center gap-2.5 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors">
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </a>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ── Mobile overlay ── */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Mobile Sidebar ── */}
      <aside className={`fixed top-0 bottom-0 left-0 z-50 w-[220px] bg-[#1D1D22] border-r border-[#2A2D33] flex flex-col transform transition-transform duration-200 ease-out lg:hidden ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-14 flex items-center justify-between px-5 border-b border-[#2A2D33]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#B36357] flex items-center justify-center">
              <BookOpen className="w-3.5 h-3.5 text-white stroke-[2.5]" />
            </div>
            <span className="text-xs font-bold text-[#FDFDFD]">FocusRoom</span>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="p-1 text-[#737171] hover:text-[#FDFDFD]">
            <X className="w-4.5 h-4.5" />
          </button>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(item => (
            <NavLink key={item.name} item={item} active={isActive(item.href)}
              onClick={() => { setSidebarOpen(false); }} />
          ))}
        </nav>
      </aside>

      {/* ── Main Panel ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top Navbar */}
        <header className="h-14 bg-[#1D1D22]/80 backdrop-blur-md border-b border-[#2A2D33] flex items-center justify-between px-4 lg:px-6 z-10 shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)}
              className="p-1.5 rounded-lg hover:bg-white/[0.04] text-[#737171] hover:text-[#FDFDFD] lg:hidden transition-colors">
              <Menu className="w-4.5 h-4.5" />
            </button>

            {/* Search */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-[#0D0F12] border border-[#2A2D33] rounded-lg w-60 md:w-72 focus-within:border-[#B36357] transition-colors">
              <Search className="w-3.5 h-3.5 text-[#737171] shrink-0" />
              <input
                type="text"
                placeholder="Search rooms, notes, topics..."
                className="bg-transparent border-none text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none w-full"
              />
              <kbd className="hidden md:inline text-[9px] text-[#737171] border border-[#2A2D33] rounded px-1 py-0.5 font-mono">⌘K</kbd>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Notifications */}
            <button className="relative p-2 rounded-lg bg-transparent hover:bg-white/[0.04] text-[#737171] hover:text-[#FDFDFD] transition-colors">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#B36357] rounded-full" />
            </button>

            {/* Profile avatar */}
            <button className="w-7 h-7 rounded-full overflow-hidden border border-[#2A2D33] hover:border-accent transition-colors">
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80"
                alt="Profile"
                className="w-full h-full object-cover"
              />
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
