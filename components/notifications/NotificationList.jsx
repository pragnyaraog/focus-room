"use client";

import React from 'react';
import { BellOff } from 'lucide-react';
import NotificationItem from './NotificationItem';

export default function NotificationList({ notifications, onMarkRead, onAction }) {
  if (notifications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#1D1D22] border border-[#2A2D33] flex items-center justify-center">
          <BellOff className="w-6 h-6 text-[#737171]" />
        </div>
        <div>
          <p className="text-sm font-semibold text-[#9E9B9A]">No notifications</p>
          <p className="text-xs text-[#737171] mt-1">You're all caught up — nothing to see here.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#2A2D33] bg-[#1D1D22] overflow-hidden divide-y divide-[#2A2D33]/40">
      {notifications.map(notif => (
        <NotificationItem
          key={notif.id}
          notification={notif}
          onMarkRead={onMarkRead}
          onAction={onAction}
        />
      ))}
    </div>
  );
}
