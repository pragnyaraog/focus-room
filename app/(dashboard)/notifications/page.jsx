"use client";

import React, { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import NotificationList from '@/components/notifications/NotificationList';
import { useNotificationContext } from '@/context/NotificationContext';
import { respondToFollowRequest } from '@/app/actions/social';
import { useRouter } from 'next/navigation';

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'messages', label: 'Messages' },
  { value: 'room_invites', label: 'Room Invites' },
  { value: 'partner_invites', label: 'Partner Invites' },
  { value: 'shared_notes', label: 'Shared Notes' },
  { value: 'ai', label: 'AI' },
  { value: 'reminders', label: 'Session Reminders' },
];

export default function NotificationsPage() {
  const { notifications, unreadCount, markOneRead, markAllRead, refresh, loadMore, loadingMore, hasMore } = useNotificationContext();
  const [activeTab, setActiveTab] = useState('all');
  const router = useRouter();

  const handleAction = async (id, actionType, actionUrl) => {
    markOneRead(id);
    if (actionType === 'accept' || actionType === 'decline') {
      await respondToFollowRequest(id, actionType);
      if (refresh) refresh();
    } else if (actionUrl) {
      router.push(actionUrl);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto py-8 px-4 sm:px-6 lg:px-8 pb-16">
      {/* Page header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#B36357]/10 flex items-center justify-center">
            <Bell className="w-5 h-5 text-[#B36357]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#FDFDFD] tracking-tight">Notifications</h1>
            <p className="text-xs text-[#737171] mt-0.5">
              {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <Button
            onClick={markAllRead}
            variant="outline"
            className="h-8 px-3 text-[11px] font-bold text-[#737171] hover:text-[#FDFDFD] border-[#2A2D33] hover:border-[#B36357]/30 rounded-lg flex items-center gap-1.5"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="all" onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap h-auto gap-1 bg-[#1D1D22] p-1 border border-[#2A2D33]/60 rounded-xl mb-6">
          {CATEGORIES.map(cat => (
            <TabsTrigger
              key={cat.value}
              value={cat.value}
              className="text-[11px] px-3 py-1.5 rounded-lg data-[state=active]:bg-[#B36357]/10 data-[state=active]:text-[#B36357]"
            >
              {cat.label}
              {cat.value === 'unread' && unreadCount > 0 && (
                <span className="ml-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[#B36357] text-[#0D0F12] text-[9px] font-black leading-none px-1">
                  {unreadCount}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {CATEGORIES.map(cat => {
          const filteredNotifications =
            cat.value === 'all' ? notifications :
            cat.value === 'unread' ? notifications.filter(n => n.unread) :
            notifications.filter(n => n.category === cat.value);

          return (
            <TabsContent key={cat.value} value={cat.value} className="space-y-6">
              <NotificationList
                notifications={filteredNotifications}
                onMarkRead={markOneRead}
                onAction={handleAction}
              />
              
              {hasMore && filteredNotifications.length > 0 && (
                <div className="flex justify-center mt-6">
                  <Button
                    onClick={loadMore}
                    disabled={loadingMore}
                    variant="outline"
                    className="h-9 px-4 text-xs font-bold text-[#9E9B9A] border-[#2A2D33] hover:border-[#B36357]/30 rounded-xl"
                  >
                    {loadingMore ? 'Loading...' : 'Load More'}
                  </Button>
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
