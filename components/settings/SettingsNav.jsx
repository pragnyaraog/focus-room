"use client";

import React from 'react';
import { User, Shield, Bell } from 'lucide-react';

const navItems = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

export default function SettingsNav({ activeSection, onSectionChange }) {
  return (
    <nav className="flex flex-col gap-1 w-full max-w-none md:max-w-[220px] shrink-0" aria-label="Settings navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;

        return (
          <button
            key={item.id}
            onClick={() => onSectionChange(item.id)}
            type="button"
            className={`
              relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors duration-150 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#B36357]
              ${isActive
                ? 'bg-[#2A2D33]/40 text-[#FDFDFD]'
                : 'text-[#9E9B9A] hover:bg-[#2A2D33]/20 hover:text-[#FDFDFD]'}
            `}
            aria-current={isActive ? 'page' : undefined}
          >
            {isActive && (
              <div className="absolute left-0 top-1/2 -translate-y-1/2 h-3/4 w-[3px] bg-[#B36357] rounded-r-full" />
            )}
            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#B36357]' : ''}`} />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
