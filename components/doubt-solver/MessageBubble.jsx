import React from 'react';
import UserMessage from './UserMessage';
import AiMessage from './AiMessage';

export default function MessageBubble({ message, onRegenerate }) {
  if (message.role === 'user') {
    return <UserMessage messageText={message.text} />;
  }
  return <AiMessage message={message} onRegenerate={onRegenerate} />;
}
