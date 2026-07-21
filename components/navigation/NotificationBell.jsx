"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Bell, BellOff, Check, Sparkles, Users, Clock } from 'lucide-react';
import { MOCK_NOTIFICATIONS } from '@/components/notifications/data';

export default function NotificationBell({ unreadCount = 3 }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);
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

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    if (open) document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const localUnread = notifications.filter(n => n.unread).length;

  const markAllRead = (e) => {
    e.stopPropagation();
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell trigger button */}
      <button
        onClick={() => setOpen(v => !v)}
        className="relative p-2 rounded-lg text-[#737171] hover:text-[#FDFDFD] hover:bg-white/[0.04] transition-colors duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        aria-label={`Notifications${localUnread > 0 ? `, ${localUnread} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell className="w-4.5 h-4.5" />
        {localUnread > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] flex items-center justify-center rounded-full bg-[#B36357] text-[#0D0F12] text-[8px] font-black leading-none px-0.5 ring-2 ring-[#1D1D22]">
            {localUnread > 9 ? '9+' : localUnread}
          </span>
        )}
      </button>

      {/* Notification Dropdown */}
      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-[360px] bg-[#1D1D22] border border-[#2A2D33] rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
          role="dialog"
          aria-label="Notifications panel"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2D33]">
            <h3 className="text-sm font-bold text-[#FDFDFD]">Notifications</h3>
            {localUnread > 0 && (
              <button
                onClick={markAllRead}
                className="text-[10px] font-semibold text-[#737171] hover:text-[#B36357] transition-colors outline-none"
              >
                Mark all as read
              </button>
            )}
          </div>

          {/* Notification list */}
          <div className="max-h-[340px] overflow-y-auto divide-y divide-[#2A2D33]/40">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2 text-[#737171]">
                <BellOff className="w-6 h-6" />
                <p className="text-xs font-medium">You're all caught up</p>
              </div>
            ) : (
              notifications.map(notif => {
                const Icon = notif.icon;
                return (
                  <div
                    key={notif.id}
                    className={`relative flex items-start gap-3 px-4 py-3 transition-colors duration-150 cursor-pointer group
                      ${notif.unread ? 'bg-white/[0.04]' : 'hover:bg-white/[0.02]'}`}
                  >
                    {/* Unread indicator dot */}
                    {notif.unread && (
                      <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-[#B36357] shrink-0" />
                    )}

                    {/* Icon */}
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: `${notif.iconColor}15` }}
                    >
                      <Icon className="w-3.5 h-3.5" style={{ color: notif.iconColor }} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold leading-snug line-clamp-1 ${notif.unread ? 'text-[#FDFDFD]' : 'text-[#9E9B9A]'}`}>
                        {notif.title}
                      </p>
                      <p className="text-[10px] text-[#737171] leading-snug mt-0.5 line-clamp-1">
                        {notif.body}
                      </p>
                    </div>

                    {/* Timestamp */}
                    <span className="text-[9px] text-[#737171] shrink-0 mt-0.5 whitespace-nowrap">
                      {notif.time}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-[#2A2D33] px-4 py-2.5 text-center">
            <a
              href="/notifications"
              className="text-[10px] font-semibold text-[#737171] hover:text-[#B36357] transition-colors"
              onClick={() => setOpen(false)}
            >
              View all notifications
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
