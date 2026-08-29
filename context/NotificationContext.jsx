"use client";

import React, { createContext, useContext } from "react";
import { useAuth } from "./AuthContext";
import { useNotifications } from "@/hooks/use-notifications";

const NotificationContext = createContext({
  notifications: [],
  unreadCount: 0,
  loading: true,
  loadingMore: false,
  hasMore: false,
  markOneRead: async () => {},
  markAllRead: async () => {},
  loadMore: async () => {},
  refresh: async () => {},
});

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const notificationState = useNotifications(user?.id);

  return (
    <NotificationContext.Provider value={notificationState}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotificationContext() {
  return useContext(NotificationContext);
}
