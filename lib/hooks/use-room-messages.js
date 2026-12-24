'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getMessageHistory, sendMessage } from '@/app/actions/messages';

const PAGE = 50;

function formatMessage(message, userId) {
  const isOwn = message.sender_id === userId;
  const name = message.profiles?.full_name || (isOwn ? 'You' : 'Member');
  return {
    id: message.id,
    senderId: message.sender_id,
    sender: name,
    initials: name.trim().split(/\s+/).map((word) => word[0]).join('').slice(0, 2).toUpperCase(),
    text: message.content,
    timestamp: new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    isOwn,
    created_at: message.created_at,
    avatar: message.profiles?.avatar_url,
  };
}

export function useRoomMessages(roomId) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const controller = useRef(null);

  useEffect(() => {
    if (!roomId) return;
    let active = true;
    let channel;
    let timer;
    let queued;
    let syncing = false;
    let paging = false;
    let user;
    let current = [];
    const client = createClient();
    setMessages([]);
    setLoading(true);
    setMore(false);
    setError('');

    function merge(batch) {
      if (!active) return;
      const byId = new Map(current.map((message) => [message.id, message]));
      for (const item of batch) byId.set(item.id, formatMessage(item, user.id));
      current = [...byId.values()].sort((a, b) =>
        a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
      setMessages(current);
    }

    async function history(cursor) {
      const result = await getMessageHistory(roomId, PAGE, cursor?.created_at, cursor?.id);
      if (!result.success) throw new Error(result.error);
      return result.messages;
    }

    async function sync() {
      if (!active || !user || syncing) return;
      syncing = true;
      try {
        const known = new Set(current.map(({ id }) => id));
        let batch = await history();
        if (active && !current.length) setMore(batch.length === PAGE);
        // Reconcile missed inserts after joining or reconnecting.
        for (let i = 0; active && i < 10; i++) {
          merge(batch);
          if (!known.size || batch.length < PAGE || batch.some(({ id }) => known.has(id))) break;
          if (i === 9) {
            setError('A long disconnect left a gap in chat. Reload to browse the full history.');
            return;
          }
          batch = await history(batch[0]);
        }
        if (active) setError('');
      } catch (failure) {
        if (active) setError(failure.message || 'Could not load chat.');
      } finally {
        syncing = false;
        if (active) setLoading(false);
      }
    }

    controller.current = {
      async older() {
        if (paging || !current.length) return;
        paging = true;
        try {
          const batch = await history(current[0]);
          if (active) { merge(batch); setMore(batch.length === PAGE); }
        } catch { if (active) setError('Could not load older messages.'); }
        finally { paging = false; }
      },
      async send(content) {
        if (!user || !active) return false;
        try {
          const result = await sendMessage(roomId, content);
          if (!active) return false;
          if (result.success) { merge([result.message]); setError(''); return true; }
          setError(result.error);
        } catch { if (active) setError('Could not send the message.'); }
        return false;
      },
    };

    async function start() {
      const result = await client.auth.getUser();
      if (!active) return;
      user = result.data.user;
      if (!user) { setError('Sign in to use room chat.'); setLoading(false); return; }
      channel = client.channel('focusroom-v4-chat:' + roomId)
        .on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'room_messages', filter: 'room_id=eq.' + roomId,
        }, () => {
          clearTimeout(queued);
          queued = setTimeout(() => void sync(), 120);
        })
        .subscribe((status) => { if (status === 'SUBSCRIBED') void sync(); });
      void sync();
      timer = setInterval(() => void sync(), 10000);
    }
    void start().catch(() => {
      if (active) { setError('Could not connect to room chat.'); setLoading(false); }
    });
    return () => {
      active = false;
      controller.current = null;
      clearInterval(timer);
      clearTimeout(queued);
      if (channel) void client.removeChannel(channel);
    };
  }, [roomId]);

  const send = useCallback((content) => controller.current?.send(content), []);
  const older = useCallback(() => controller.current?.older(), []);
  return { messages, loading, error, more, older, send };
}
