'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Video, Brain, HelpCircle, FileText,
  BarChart2, Calendar, Settings, LogOut, Search,
  Menu, X, BookOpen, Users, ChevronDown
} from 'lucide-react';
import StreakIndicator from '@/components/navigation/StreakIndicator';
import NotificationBell from '@/components/navigation/NotificationBell';
import UserMenu from '@/components/navigation/UserMenu';
import { useAuth } from '@/context/AuthContext';
import { SignOutForm } from '@/components/auth/SignOutForm';
import { setMyPresence } from '@/app/actions/social';
import ProfileAvatar from '../profile/ProfileAvatar';

const navItems = [
  { name: 'Dashboard',     icon: LayoutDashboard, href: '/dashboard' },
  { name: 'Study Rooms',   icon: Video,            href: '/study-rooms' },
  { name: 'AI Match',      icon: Brain,            href: '/ai-matching' },
  { name: 'AI Quizzes',    icon: BookOpen,         href: '/quizzes' },
  { name: 'Flashcards',    icon: BookOpen,         href: '/flashcards' },
  { name: 'Doubt Solver',  icon: HelpCircle,       href: '/doubt-solver' },
  { name: 'Notes',         icon: FileText,         href: '/notes' },
  { name: 'Calendar',      icon: Calendar,         href: '/planner' },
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
      className={`flex min-h-10 items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-150 group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B36357]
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

export default function MainLayout({ children, streakCount }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, profile } = useAuth();

  const syncPresence = useCallback(() => {
    void setMyPresence(document.visibilityState === 'visible');
  }, []);

  useEffect(() => {
    if (!user?.id) return undefined;
    syncPresence();
    const timer = window.setInterval(syncPresence, 30000);
    document.addEventListener('visibilitychange', syncPresence);
    window.addEventListener('pagehide', () => { void setMyPresence(false); }, { once: true });
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncPresence);
      void setMyPresence(false);
    };
  }, [syncPresence, user?.id]);

  const isActive = (href) => {
    if (href === '/dashboard' && pathname === '/dashboard') return true;
    if (href !== '/dashboard' && pathname?.startsWith(href)) return true;
    return false;
  };

  const isVideoRoom = pathname && pathname.startsWith('/study-rooms/') && pathname !== '/study-rooms/new';

  if (isVideoRoom) {
    return (
      <div className="min-h-screen bg-transparent text-[#FDFDFD]">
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
          <span className="text-xs font-bold tracking-wide text-[#FDFDFD]">AI FocusRoom</span>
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
              aria-label="Sidebar account menu" aria-expanded={profileOpen} onClick={() => setProfileOpen(v => !v)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors group"
            >
              <ProfileAvatar src={profile?.avatar_url} name={profile?.full_name || profile?.username || ''} className="w-7 h-7 rounded-full object-cover border border-[#2A2D33] text-[10px]" />
              <div className="flex-1 min-w-0 text-left">
                <p className="text-[11px] font-semibold text-[#FDFDFD] truncate">{profile?.full_name || 'User'}</p>
                <p className="text-[9px] text-[#737171] truncate">{user?.email || ''}</p>
              </div>
              <ChevronDown className={`w-3 h-3 text-[#737171] transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
            </button>
            {profileOpen && (
              <div className="mt-1 mx-1 bg-[#1D1D22] border border-[#2A2D33] rounded-lg overflow-hidden">
                <SignOutForm className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors">
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </SignOutForm>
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
      <aside id="mobile-navigation" aria-label="Main navigation" aria-modal="true" role="dialog" className={`fixed top-0 bottom-0 left-0 z-50 w-[min(86vw,280px)] bg-[#1D1D22] border-r border-[#2A2D33] flex flex-col transform transition-transform duration-200 ease-out lg:hidden ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-14 flex items-center justify-between px-5 border-b border-[#2A2D33]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#B36357] flex items-center justify-center">
              <BookOpen className="w-3.5 h-3.5 text-white stroke-[2.5]" />
            </div>
            <span className="text-xs font-bold text-[#FDFDFD]">AI FocusRoom</span>
          </div>
          <button aria-label="Close navigation" onClick={() => setSidebarOpen(false)} className="min-h-10 min-w-10 grid place-items-center rounded-lg text-[#9E9B9A] hover:bg-white/[0.05] hover:text-[#FDFDFD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B36357]">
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
        <header className="h-14 bg-[#1D1D22]/80 backdrop-blur-md border-b border-[#2A2D33] flex items-center justify-between px-3 sm:px-4 lg:px-6 z-10 shrink-0">
          <div className="flex items-center gap-3">
            <button aria-label="Open navigation" aria-controls="mobile-navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}
              className="min-h-10 min-w-10 grid place-items-center rounded-lg hover:bg-white/[0.04] text-[#9E9B9A] hover:text-[#FDFDFD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B36357] lg:hidden transition-colors">
              <Menu className="w-4.5 h-4.5" />
            </button>

            {/* Search */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-[#0D0F12] border border-[#2A2D33] rounded-lg w-60 md:w-72 focus-within:border-[#B36357] transition-colors">
              <Search className="w-3.5 h-3.5 text-[#737171] shrink-0" />
              <input
                type="text"
                placeholder="Search rooms, notes, topics..."
                className="bg-transparent border-none text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none w-full"
              />
              <kbd className="hidden md:inline text-[9px] text-[#737171] border border-[#2A2D33] rounded px-1 py-0.5 font-mono">⌘K</kbd>
            </div>
          </div>

          {/* ── Right section: Streak · Bell · User ── */}
          <div className="flex items-center gap-3">
            {streakCount !== null && <StreakIndicator streakCount={streakCount} />}
            <NotificationBell unreadCount={3} />
            <UserMenu />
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
