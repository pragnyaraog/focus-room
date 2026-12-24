'use client';

import { useRoomMessages } from '@/lib/hooks/use-room-messages';

// Compatibility adapter for callers that still use the legacy message shape.
export function useChat({ roomId }) {
  const { messages, loading, error, send } = useRoomMessages(roomId);
  return {
    messages: messages.map((message) => ({
      id: message.id,
      content: message.text,
      created_at: message.created_at,
      user_id: message.senderId,
      users: { id: message.senderId, name: message.sender, avatar_url: message.avatar },
    })),
    sendMessage: send,
    isLoading: loading,
    error,
  };
}
