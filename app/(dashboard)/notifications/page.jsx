"use client";

import React, { useState, useMemo } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import NotificationList from '@/components/notifications/NotificationList';
import { MOCK_NOTIFICATIONS } from '@/components/notifications/data';

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'invites', label: 'Invites' },
];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);
  const [activeTab, setActiveTab] = useState('all');

  const unreadCount = useMemo(
    () => notifications.filter(n => n.unread).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'all') return notifications;
    if (activeTab === 'unread') return notifications.filter(n => n.unread);
    return notifications.filter(n => n.category === activeTab);
  }, [notifications, activeTab]);

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
  };

  const markOneRead = (id) => {
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, unread: false } : n)
    );
  };

  const handleAction = (id, actionType) => {
    // Mock action handler — in prod this would call an API
    console.log(`Action "${actionType}" on notification ${id}`);
    // Auto-mark as read when actioned
    markOneRead(id);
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
        <TabsList>
          {CATEGORIES.map(cat => (
            <TabsTrigger key={cat.value} value={cat.value}>
              {cat.label}
              {cat.value === 'unread' && unreadCount > 0 && (
                <span className="ml-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[#B36357] text-[#0D0F12] text-[9px] font-black leading-none px-1">
                  {unreadCount}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {CATEGORIES.map(cat => (
          <TabsContent key={cat.value} value={cat.value}>
            <NotificationList
              notifications={
                cat.value === 'all' ? notifications :
                cat.value === 'unread' ? notifications.filter(n => n.unread) :
                notifications.filter(n => n.category === cat.value)
              }
              onMarkRead={markOneRead}
              onAction={handleAction}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
