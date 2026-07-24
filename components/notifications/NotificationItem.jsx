"use client";

import React from 'react';
import { Check, X as XIcon, Bell, Users, Sparkles, Clock, MessageSquare, AlertTriangle, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';

const ICON_MAP = {
  bell: Bell,
  users: Users,
  sparkles: Sparkles,
  clock: Clock,
  message: MessageSquare,
  mention: MessageSquare,
  file: FileText,
  alert: AlertTriangle,
};

export default function NotificationItem({ notification, onMarkRead, onAction }) {
  const router = useRouter();

  let Icon = notification.icon;
  if (!Icon || typeof Icon === 'string') {
    const key = (notification.iconName || notification.icon || 'bell').toString().toLowerCase();
    Icon = ICON_MAP[key] || Bell;
  }

  const action = notification.action;

  const handleItemClick = () => {
    if (notification.unread) {
      onMarkRead?.(notification.id);
    }
    if (notification.action_url) {
      router.push(notification.action_url);
    }
  };

  return (
    <div
      onClick={handleItemClick}
      className={`relative flex items-start gap-4 px-5 py-4 transition-colors duration-150 group border-b border-[#2A2D33]/40 last:border-b-0 cursor-pointer
        ${notification.unread ? 'bg-white/[0.03]' : 'hover:bg-white/[0.02]'}`}
    >
      {/* Unread dot */}
      {notification.unread && (
        <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#B36357] shrink-0" />
      )}

      {/* Icon */}
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
        style={{ backgroundColor: `${notification.iconColor || '#B36357'}12` }}
      >
        <Icon className="w-4 h-4" style={{ color: notification.iconColor || '#B36357' }} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className={`text-[13px] font-semibold leading-snug ${notification.unread ? 'text-[#FDFDFD]' : 'text-[#9E9B9A]'}`}>
          {notification.title}
        </p>
        <p className="text-[11px] text-[#737171] leading-relaxed mt-1 line-clamp-2">
          {notification.body}
        </p>

        {/* Action Buttons */}
        {action && (
          <div className="flex items-center gap-2 mt-2.5">
            {action.type === 'accept_decline' ? (
              <>
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    onAction?.(notification.id, 'accept', notification.action_url);
                  }}
                  className="h-7 px-3 text-[10px] font-bold bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20 border border-[#22C55E]/20 rounded-lg"
                >
                  <Check className="w-3 h-3 mr-1" />
                  Accept
                </Button>
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    onAction?.(notification.id, 'decline', notification.action_url);
                  }}
                  variant="outline"
                  className="h-7 px-3 text-[10px] font-bold text-[#737171] hover:text-red-400 border-[#2A2D33] hover:border-red-500/30 hover:bg-red-500/5 rounded-lg"
                >
                  <XIcon className="w-3 h-3 mr-1" />
                  Decline
                </Button>
              </>
            ) : action.label ? (
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  onAction?.(notification.id, action.type, notification.action_url);
                }}
                variant="outline"
                className="h-7 px-3 text-[10px] font-bold text-[#9E9B9A] hover:text-[#FDFDFD] border-[#2A2D33] hover:border-[#B36357]/40 hover:bg-[#B36357]/5 rounded-lg"
              >
                {action.label}
              </Button>
            ) : null}
          </div>
        )}
      </div>

      {/* Timestamp + Mark read */}
      <div className="flex flex-col items-end gap-2 shrink-0 mt-0.5">
        <span className="text-[10px] text-[#737171] whitespace-nowrap font-medium">
          {notification.time}
        </span>
        {notification.unread && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMarkRead?.(notification.id);
            }}
            className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#737171] hover:text-[#22C55E] hover:bg-[#22C55E]/10 transition-all duration-150 outline-none"
            title="Mark as read"
            aria-label="Mark as read"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
