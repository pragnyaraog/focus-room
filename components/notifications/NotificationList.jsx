"use client";

import React from 'react';
import { BellOff } from 'lucide-react';
import NotificationItem from './NotificationItem';

function groupNotifications(notifs) {
  const groups = {
    today: [],
    yesterday: [],
    earlier: []
  };

  const todayStr = new Date().toDateString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  notifs.forEach(notif => {
    const date = new Date(notif.created_at);
    const dateStr = date.toDateString();

    if (dateStr === todayStr) {
      groups.today.push(notif);
    } else if (dateStr === yesterdayStr) {
      groups.yesterday.push(notif);
    } else {
      groups.earlier.push(notif);
    }
  });

  return groups;
}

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

  const groups = groupNotifications(notifications);

  const renderGroup = (title, items) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2 mb-6 last:mb-0">
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#737171] px-1">
          {title}
        </h3>
        <div className="rounded-xl border border-[#2A2D33] bg-[#1D1D22] overflow-hidden divide-y divide-[#2A2D33]/40">
          {items.map(notif => (
            <NotificationItem
              key={notif.id}
              notification={notif}
              onMarkRead={onMarkRead}
              onAction={onAction}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {renderGroup('Today', groups.today)}
      {renderGroup('Yesterday', groups.yesterday)}
      {renderGroup('Earlier', groups.earlier)}
    </div>
  );
}
