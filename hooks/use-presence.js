'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

/**
 * usePresence
 * ──────────────────────────────────────────────────────────────────
 * Manages Supabase Realtime Presence for a study room.
 *
 * One channel `room:<roomId>` is created and owned here.
 * The same channelRef is shared with use-webrtc and use-whiteboard
 * (they add broadcast listeners to it after subscription).
 *
 * Presence metadata per user:
 *   { user_id, name, avatar, micOn, camOn, handRaised, screenSharing, joinedAt }
 *
 * @param {{ roomId: string, user: { id, name, avatar } | null }} params
 * @returns {{
 *   participants: Object[],           — all present users (including self)
 *   connectionStatus: string,         — 'CONNECTING'|'CONNECTED'|'DISCONNECTED'|'RECONNECTING'
 *   channelRef: React.MutableRefObject,
 *   myPresence: Object|null,
 *   updatePresence: (meta: Object) => Promise<void>,
 *   leave: () => Promise<void>,
 * }}
 */
export function usePresence({ roomId, user }) {
  const [participants, setParticipants] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('CONNECTING');
  const [myPresence, setMyPresence] = useState(null);
  const channelRef = useRef(null);

  // Mutable snapshot of our own presence metadata (avoids stale closure issues)
  const myMetaRef = useRef({
    micOn: true,
    camOn: false,
    handRaised: false,
    screenSharing: false,
  });

  /** Flatten Supabase presenceState into a plain array */
  const syncParticipants = useCallback((channel) => {
    const raw = channel.presenceState();
    const all = Object.values(raw)
      .flat()
      .map((p) => ({
        ...p,
        micOn: p.micOn ?? true,
        camOn: p.camOn ?? false,
        handRaised: p.handRaised ?? false,
        screenSharing: p.screenSharing ?? false,
      }));
    setParticipants(all);
  }, []);

  /** Broadcast updated presence metadata (mic/cam/hand state) */
  const updatePresence = useCallback(
    async (metadata) => {
      const ch = channelRef.current;
      if (!ch || !user) return;

      const updated = {
        user_id: user.id,
        name: user.name,
        avatar: user.avatar || null,
        ...myMetaRef.current,
        ...metadata,
        joinedAt: myMetaRef.current.joinedAt,
      };
      myMetaRef.current = { ...myMetaRef.current, ...metadata };
      setMyPresence(updated);
      await ch.track(updated);
    },
    [user]
  );

  /** Gracefully untrack this user and clean up the channel */
  const leave = useCallback(async () => {
    const ch = channelRef.current;
    if (!ch) return;
    try {
      await ch.untrack();
    } finally {
      supabase.removeChannel(ch);
      channelRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!roomId || !user?.id || !isSupabaseConfigured) {
      setConnectionStatus('DISCONNECTED');
      return;
    }

    const channel = supabase.channel(`room:${roomId}`, {
      config: {
        presence: { key: user.id },
        // Allow broadcast from self so whiteboard/webrtc echo-test works
        broadcast: { self: false, ack: false },
      },
    });

    channelRef.current = channel;

    channel
      .on('presence', { event: 'sync' }, () => syncParticipants(channel))
      .on('presence', { event: 'join' }, () => syncParticipants(channel))
      .on('presence', { event: 'leave' }, () => syncParticipants(channel))
      .subscribe(async (status) => {
        switch (status) {
          case 'SUBSCRIBED': {
            setConnectionStatus('CONNECTED');
            const now = Date.now();
            const initial = {
              user_id: user.id,
              name: user.name,
              avatar: user.avatar || null,
              ...myMetaRef.current,
              joinedAt: now,
            };
            myMetaRef.current = { ...myMetaRef.current, joinedAt: now };
            setMyPresence(initial);
            await channel.track(initial);
            break;
          }
          case 'CHANNEL_ERROR':
            setConnectionStatus('DISCONNECTED');
            break;
          case 'TIMED_OUT':
            setConnectionStatus('RECONNECTING');
            break;
          case 'CLOSED':
            setConnectionStatus('DISCONNECTED');
            break;
        }
      });

    return () => {
      channel
        .untrack()
        .catch(() => {})
        .finally(() => {
          supabase.removeChannel(channel);
        });
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, user?.id]);

  return {
    participants,
    connectionStatus,
    channelRef,
    myPresence,
    updatePresence,
    leave,
  };
}
