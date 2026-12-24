"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Bell, BellOff, Check, Sparkles, Users, Clock, MessageSquare, AlertTriangle, FileText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useNotificationContext } from '@/context/NotificationContext';

const ICON_MAP = {
  bell: Bell,
  users: Users,
  sparkles: Sparkles,
  clock: Clock,
  message: MessageSquare,
  mention: MessageSquare,
  file: FileText,
  alert: AlertTriangle
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, loading, unavailable, refresh, markOneRead, markAllRead } = useNotificationContext();
  const containerRef = useRef(null);
  const router = useRouter();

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

  const handleMarkAllRead = (e) => {
    e.stopPropagation();
    markAllRead();
  };

  const handleItemClick = (notif) => {
    markOneRead(notif.id);
    setOpen(false);
    if (notif.action_url) {
      router.push(notif.action_url);
    }
  };

  // Limit display list in dropdown to recent 5 items to keep it clean
  const dropdownList = notifications.slice(0, 5);

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell trigger button */}
      <button
        onClick={() => setOpen(v => !v)}
        className="relative p-2 rounded-lg text-[#737171] hover:text-[#FDFDFD] hover:bg-white/[0.04] transition-colors duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell className="w-4.5 h-4.5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] flex items-center justify-center rounded-full bg-[#B36357] text-[#0D0F12] text-[8px] font-black leading-none px-0.5 ring-2 ring-[#1D1D22]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown */}
      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-[min(360px,calc(100vw-1.5rem))] bg-[#1D1D22] border border-[#2A2D33] rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
          role="dialog"
          aria-label="Notifications panel"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2D33]">
            <h3 className="text-sm font-bold text-[#FDFDFD]">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[10px] font-semibold text-[#737171] hover:text-[#B36357] transition-colors outline-none"
              >
                Mark all as read
              </button>
            )}
          </div>

          {/* Notification list */}
          <div className="max-h-[340px] overflow-y-auto divide-y divide-[#2A2D33]/40">
            {unavailable ? (
              <div role="status" className="grid gap-2 p-4 text-sm text-[#B8B5B4]">
                Notifications are temporarily unavailable.
                <button onClick={refresh} disabled={loading} className="justify-self-start text-[#FFAA99] underline">Retry notifications</button>
              </div>
            ) : loading && dropdownList.length === 0 ? (
              <p role="status" className="p-4 text-sm text-[#B8B5B4]">Loading notifications…</p>
            ) : dropdownList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2 text-[#737171]">
                <BellOff className="w-6 h-6" />
                <p className="text-xs font-medium">You're all caught up</p>
              </div>
            ) : (
              dropdownList.map(notif => {
                const Icon = ICON_MAP[notif.iconName] || Bell;
                return (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => handleItemClick(notif)}
                    className={`relative w-full text-left flex items-start gap-3 px-4 py-3 transition-colors duration-150 cursor-pointer group focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B36357]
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
                  </button>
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
