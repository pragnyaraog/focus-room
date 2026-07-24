'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  getNotifications as getNotificationsAction,
  getUnreadCount as getUnreadCountAction,
  markAsRead as markAsReadAction,
  markAllAsRead as markAllAsReadAction
} from '@/app/actions/notifications';

function formatTime(createdAtStr) {
  const created = new Date(createdAtStr);
  const now = new Date();
  const diffMs = now - created;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}

function mapDatabaseNotification(notif) {
  const isInvite = notif.type === 'room_invite' || notif.type === 'study_partner_invite_accepted';
  
  let action = null;
  if (notif.type === 'room_invite' && !notif.action_label) {
    action = { type: 'accept_decline' };
  } else if (notif.action_label) {
    action = { type: notif.type, label: notif.action_label };
  }

  // Determine icon & color based on type
  let iconName = 'bell';
  let iconColor = '#B36357';

  switch (notif.type) {
    case 'study_partner_invite_accepted':
      iconName = 'users';
      iconColor = '#22C55E';
      break;
    case 'room_invite':
      iconName = 'users';
      iconColor = '#22C55E';
      break;
    case 'ai_coach_suggestion':
      iconName = 'sparkles';
      iconColor = '#8B5CF6';
      break;
    case 'new_message':
      iconName = 'message';
      iconColor = '#4F46E5';
      break;
    case 'mention':
      iconName = 'mention';
      iconColor = '#4F46E5';
      break;
    case 'session_reminder':
      iconName = 'clock';
      iconColor = '#D9A441';
      break;
  }

  return {
    id: notif.id,
    type: notif.type,
    category: isInvite ? 'invites' : (notif.type === 'ai_coach_suggestion' ? 'ai' : 'system'),
    title: notif.title,
    body: notif.body,
    unread: !notif.is_read,
    action,
    action_url: notif.action_url,
    time: formatTime(notif.created_at),
    created_at: notif.created_at,
    iconName,
    iconColor,
  };
}

export function useNotifications(userId) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const subscriptionRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [notifsRes, countRes] = await Promise.all([
        getNotificationsAction('all'),
        getUnreadCountAction(),
      ]);

      if (notifsRes.data) {
        setNotifications(notifsRes.data.map(mapDatabaseNotification));
      }
      if (countRes.data !== undefined) {
        setUnreadCount(countRes.data);
      }
    } catch (e) {
      console.error('[useNotifications] fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // Initial fetch and Realtime subscription
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    fetchNotifications();

    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel(`notifications:user:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        async (payload) => {
          if (payload.eventType === 'INSERT') {
            const mapped = mapDatabaseNotification(payload.new);
            setNotifications((prev) => {
              if (prev.some((n) => n.id === mapped.id)) return prev;
              return [mapped, ...prev];
            });
            setUnreadCount((prev) => prev + 1);
          } else if (payload.eventType === 'UPDATE') {
            const mapped = mapDatabaseNotification(payload.new);
            setNotifications((prev) =>
              prev.map((n) => (n.id === mapped.id ? mapped : n))
            );
            // Re-fetch unread count to keep it completely in sync
            const countRes = await getUnreadCountAction();
            if (countRes.data !== undefined) {
              setUnreadCount(countRes.data);
            }
          } else if (payload.eventType === 'DELETE') {
            setNotifications((prev) => prev.filter((n) => n.id !== payload.old.id));
            const countRes = await getUnreadCountAction();
            if (countRes.data !== undefined) {
              setUnreadCount(countRes.data);
            }
          }
        }
      )
      .subscribe();

    subscriptionRef.current = channel;

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }
    };
  }, [userId, fetchNotifications]);

  const markOneRead = useCallback(async (id) => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      await markAsReadAction(id);
    } catch (e) {
      console.error('[useNotifications] markAsRead error:', e);
      // Revert if error
      fetchNotifications();
    }
  }, [fetchNotifications]);

  const markAllRead = useCallback(async () => {
    // Optimistic update
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    setUnreadCount(0);

    try {
      await markAllAsReadAction();
    } catch (e) {
      console.error('[useNotifications] markAllAsRead error:', e);
      // Revert if error
      fetchNotifications();
    }
  }, [fetchNotifications]);

  return {
    notifications,
    unreadCount,
    loading,
    markOneRead,
    markAllRead,
    refresh: fetchNotifications,
  };
}
