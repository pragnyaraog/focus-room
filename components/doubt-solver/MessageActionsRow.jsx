"use client";

import React, { useState } from 'react';
import { Copy, Check, RotateCcw, ThumbsUp, ThumbsDown } from 'lucide-react';

export default function MessageActionsRow({ messageText = '', onRegenerate }) {
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error('Failed to copy message content', err);
    }
  };

  const handleLike = () => {
    setLiked(!liked);
    if (disliked) setDisliked(false);
  };

  const handleDislike = () => {
    setDisliked(!disliked);
    if (liked) setLiked(false);
  };

  return (
    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 mt-2 select-none">
      {/* Copy Button */}
      <button
        onClick={handleCopy}
        className="p-1.5 rounded hover:bg-[#2A2D33]/60 text-[#737171] hover:text-[#FDFDFD] transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        title="Copy response"
        aria-label="Copy AI response"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Copy className="h-3.5 w-3.5" />}
      </button>

      {/* Regenerate Button */}
      {onRegenerate && (
        <button
          onClick={onRegenerate}
          className="p-1.5 rounded hover:bg-[#2A2D33]/60 text-[#737171] hover:text-[#FDFDFD] transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
          title="Regenerate response"
          aria-label="Regenerate AI response"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Thumbs Up */}
      <button
        onClick={handleLike}
        className={`p-1.5 rounded hover:bg-[#2A2D33]/60 transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] ${
          liked ? 'text-[#B36357]' : 'text-[#737171] hover:text-[#FDFDFD]'
        }`}
        title="Good response"
        aria-label="Like response"
      >
        <ThumbsUp className="h-3.5 w-3.5" />
      </button>

      {/* Thumbs Down */}
      <button
        onClick={handleDislike}
        className={`p-1.5 rounded hover:bg-[#2A2D33]/60 transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] ${
          disliked ? 'text-[#B36357]' : 'text-[#737171] hover:text-[#FDFDFD]'
        }`}
        title="Bad response"
        aria-label="Dislike response"
      >
        <ThumbsDown className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
