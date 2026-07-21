'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

/**
 * useChat
 * ──────────────────────────────────────────────────────────────────
 * Manages real-time chat for a study room.
 *
 * On mount: fetches the last 100 messages from the `messages` table
 *           (with joined user profile data).
 * Live:     subscribes to INSERT events on `messages` for this room
 *           via Supabase Realtime Postgres Changes.
 * Send:     inserts to the `messages` table; the subscription delivers
 *           the new row to all other connected clients instantly.
 *
 * Offline-guest fallback: when Supabase is not configured, messages
 * are stored in component state only (cleared on reload).
 *
 * @param {{ roomId: string, user: { id, name, avatar } | null }} params
 */
export function useChat({ roomId, user }) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const subscriptionRef = useRef(null);

  // ── Initial fetch ───────────────────────────────────────────────
  useEffect(() => {
    if (!roomId) { setIsLoading(false); return; }

    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchHistory() {
      setIsLoading(true);
      setError(null);

      const { data, error: fetchErr } = await supabase
        .from('messages')
        .select(`
          id,
          content,
          created_at,
          user_id,
          users:user_id ( id, name, avatar_url )
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
        .limit(100);

      if (cancelled) return;

      if (fetchErr) {
        // If the table doesn't exist yet, treat as empty (not a fatal error)
        if (fetchErr.code !== '42P01') setError(fetchErr.message);
        setMessages([]);
      } else {
        setMessages(data || []);
      }
      setIsLoading(false);
    }

    fetchHistory();
    return () => { cancelled = true; };
  }, [roomId]);

  // ── Real-time subscription ──────────────────────────────────────
  useEffect(() => {
    if (!roomId || !isSupabaseConfigured) return;

    const sub = supabase
      .channel(`chat:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `room_id=eq.${roomId}`,
        },
        async (payload) => {
          // Fetch the full message with user profile joined
          const { data } = await supabase
            .from('messages')
            .select(`
              id,
              content,
              created_at,
              user_id,
              users:user_id ( id, name, avatar_url )
            `)
            .eq('id', payload.new.id)
            .maybeSingle();

          if (data) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === data.id)) return prev; // dedup
              return [...prev, data];
            });
          }
        }
      )
      .subscribe();

    subscriptionRef.current = sub;

    return () => {
      supabase.removeChannel(sub);
    };
  }, [roomId]);

  // ── Send ────────────────────────────────────────────────────────
  const sendMessage = useCallback(
    async (content) => {
      const text = content?.trim();
      if (!text || !user?.id || !roomId) return false;

      if (!isSupabaseConfigured) {
        // Offline-only fallback
        setMessages((prev) => [
          ...prev,
          {
            id: `local_${Date.now()}`,
            content: text,
            created_at: new Date().toISOString(),
            user_id: user.id,
            users: { id: user.id, name: user.name, avatar_url: user.avatar },
          },
        ]);
        return true;
      }

      const { error: insertErr } = await supabase.from('messages').insert({
        room_id: roomId,
        user_id: user.id,
        content: text,
      });

      if (insertErr) {
        console.warn('[Chat] Failed to send message:', insertErr.message);
        return false;
      }
      return true;
    },
    [roomId, user]
  );

  return { messages, sendMessage, isLoading, error };
}
