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
  const type = notif.type;
  
  // Categories mapping
  let category = 'system';
  if (type === 'new_message' || type === 'mention') {
    category = 'messages';
  } else if (type === 'room_invite') {
    category = 'room_invites';
  } else if (type === 'follow_request' || type === 'study_invite' || type === 'study_partner_invite_accepted') {
    category = 'partner_invites';
  } else if (type === 'note_shared') {
    category = 'shared_notes';
  } else if (type === 'ai_coach_suggestion' || type === 'ai_summary' || type === 'ai_document_processed') {
    category = 'ai';
  } else if (type === 'session_reminder') {
    category = 'reminders';
  }

  // Determine Action label and url
  let action = null;
  let action_url = notif.action_url;

  switch (type) {
    case 'new_message':
      action = { type, label: 'View Message' };
      if (!action_url) {
        action_url = notif.entity_id ? `/study-rooms/${notif.entity_id}` : '/study-rooms';
      }
      break;
    case 'room_invite':
      action = { type: 'accept_decline' };
      if (!action_url) {
        action_url = notif.entity_id ? `/study-rooms/${notif.entity_id}` : '/study-rooms';
      }
      break;
    case 'study_invite':
      action = { type, label: 'View Invite' };
      if (!action_url) {
        action_url = '/ai-matching';
      }
      break;
    case 'study_partner_invite_accepted':
      action = { type, label: 'View Partner' };
      if (!action_url) {
        action_url = '/ai-matching';
      }
      break;
    case 'note_shared':
      action = { type, label: 'Open Note' };
      if (!action_url) {
        action_url = notif.entity_id ? `/notes?noteId=${notif.entity_id}` : '/notes';
      }
      break;
    case 'ai_summary':
      action = { type, label: 'View Summary' };
      if (!action_url) {
        action_url = '/notes';
      }
      break;
    case 'ai_document_processed':
      action = { type, label: 'View Document' };
      if (!action_url) {
        action_url = '/doubt-solver';
      }
      break;
    case 'session_reminder':
      action = { type, label: 'Open Calendar' };
      if (!action_url) {
        action_url = '/planner';
      }
      break;
  }
  if ((notif.type === 'room_invite' || notif.type === 'follow_request') && notif.action_label === 'accept_decline') {
    action = { type: 'accept_decline' };
  } else if (notif.action_label) {
    action = { type: notif.type, label: notif.action_label };
  }

  // Determine icon & color based on type
  let iconName = 'bell';
  let iconColor = '#B36357';

  switch (notif.type) {
    case 'follow_request':
    case 'follow_accepted':
      iconName = 'users';
      iconColor = '#B36357';
      break;
    case 'study_invite':
    case 'study_partner_invite_accepted':
    case 'room_invite':
      iconName = 'users';
      iconColor = '#22C55E';
      break;
    case 'ai_coach_suggestion':
    case 'ai_summary':
    case 'ai_document_processed':
      iconName = 'sparkles';
      iconColor = '#8B5CF6';
      break;
    case 'new_message':
    case 'mention':
      iconName = 'message';
      iconColor = '#4F46E5';
      break;
    case 'session_reminder':
      iconName = 'clock';
      iconColor = '#D9A441';
      break;
    case 'note_shared':
      iconName = 'file';
      iconColor = '#3B82F6';
      break;
  }

  return {
    id: notif.id,
    type,
    category,
    title: notif.title,
    body: notif.message || notif.body || '',
    unread: !notif.is_read,
    action,
    action_label: notif.action_label,
    actor_id: notif.actor_id,
    action_url: action_url || (notif.actor_id ? `/profile/${notif.actor_id}` : (notif.type === 'new_message' || notif.type === 'study_invite' ? '/ai-matching' : null)),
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
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const subscriptionRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [notifsRes, countRes] = await Promise.all([
        getNotificationsAction('all', 20, 0),
        getUnreadCountAction(),
      ]);

      setUnavailable(Boolean(notifsRes.error || countRes.error));
      if (!notifsRes.error && notifsRes.data) {
        setNotifications(notifsRes.data.map(mapDatabaseNotification));
        setHasMore(notifsRes.data.length === 20);
      }
      if (!countRes.error && countRes.data !== undefined) {
        setUnreadCount(countRes.data);
      }
    } catch {
      setUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || !userId) return;
    setLoadingMore(true);
    try {
      const currentOffset = notifications.length;
      const res = await getNotificationsAction('all', 20, currentOffset);
      if (res.data && res.data.length > 0) {
        const mapped = res.data.map(mapDatabaseNotification);
        setNotifications((prev) => {
          const combined = [...prev];
          mapped.forEach((item) => {
            if (!combined.some((n) => n.id === item.id)) {
              combined.push(item);
            }
          });
          return combined;
        });
        setHasMore(res.data.length === 20);
      } else {
        setHasMore(false);
      }
    } catch (e) {
      console.error('[useNotifications] loadMore error:', e);
    } finally {
      setLoadingMore(false);
    }
  }, [userId, notifications.length, loadingMore, hasMore]);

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
        (payload) => {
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
            void fetchNotifications();
          } else if (payload.eventType === 'DELETE') {
            setNotifications((prev) =>
              prev.filter((n) => n.id !== payload.old.id)
            );
            void fetchNotifications();
          }
        }
      )
      .subscribe();

    subscriptionRef.current = channel;

    return () => {
      if (subscriptionRef.current) {
        supabase.removeChannel(subscriptionRef.current);
      }
    };
  }, [userId, fetchNotifications]);

  const markOneRead = useCallback(async (notificationId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, unread: false } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    await markAsReadAction(notificationId);
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    setUnreadCount(0);
    await markAllAsReadAction();
  }, []);

  return {
    notifications,
    unreadCount,
    loading,
    loadingMore,
    hasMore,
    unavailable,
    markOneRead,
    markAllRead,
    loadMore,
    refresh: fetchNotifications,
  };
}
