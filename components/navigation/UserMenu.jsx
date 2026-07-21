"use client";

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { User, Settings, LogOut, ChevronDown } from 'lucide-react';

const MOCK_USER = {
  name: 'Aarav Mehta',
  email: 'aarav@studyroom.ai',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80',
};

const menuItems = [
  { label: 'Profile', icon: User, href: '/profile' },
  { label: 'Settings', icon: Settings, href: '/settings' },
];

export default function UserMenu({ user = MOCK_USER }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    if (open) document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      {/* Avatar trigger */}
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 p-0.5 rounded-full hover:ring-2 hover:ring-[#B36357]/40 transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#B36357]/60"
        aria-label="User menu"
        aria-expanded={open}
      >
        <img
          src={user.avatar}
          alt={user.name}
          className="w-7 h-7 rounded-full object-cover border border-[#2A2D33]"
        />
      </button>

      {/* Dropdown panel */}
      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-52 bg-[#1D1D22] border border-[#2A2D33] rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
          role="menu"
        >
          {/* User identity header */}
          <div className="flex items-center gap-3 px-3.5 py-3 border-b border-[#2A2D33]">
            <img
              src={user.avatar}
              alt={user.name}
              className="w-8 h-8 rounded-full object-cover border border-[#2A2D33] shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-[#FDFDFD] truncate">{user.name}</span>
              <span className="text-[9px] text-[#737171] truncate">{user.email}</span>
            </div>
          </div>

          {/* Nav items */}
          <div className="py-1">
            {menuItems.map(item => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 w-full px-3.5 py-2 text-xs font-medium text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04] transition-colors duration-150 outline-none"
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 text-[#737171]" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Divider + Logout */}
          <div className="border-t border-[#2A2D33] py-1">
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false);
                // sign-out stub — wire real auth later
              }}
              className="flex items-center gap-2.5 w-full px-3.5 py-2 text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors duration-150 outline-none"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
