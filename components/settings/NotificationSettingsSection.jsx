"use client";

import React, { useState, useEffect } from 'react';
import ToggleRow from './ToggleRow';
import { Sparkles } from 'lucide-react';
import { getNotificationPreferences, updateNotificationPreferences } from '@/app/actions/notifications';

const KEY_MAPPING = {
  sessionReminders: 'session_reminders',
  partnerInvites: 'study_partner_invites',
  aiCoach: 'ai_coach_suggestions',
  newMessages: 'new_messages',
  roomInvites: 'room_invites',
  weeklyDigest: 'weekly_progress_summary',
  productUpdates: 'product_updates',
};

const INITIAL_TOGGLES = {
  sessionReminders: true,
  partnerInvites: true,
  aiCoach: false,
  newMessages: true,
  roomInvites: true,
  weeklyDigest: false,
  productUpdates: false,
};

function GroupLabel({ children }) {
  return (
    <p className="text-[9px] font-bold uppercase tracking-widest text-[#737171] mb-1 mt-5 first:mt-0">
      {children}
    </p>
  );
}

export default function NotificationSettingsSection({ showToast, isLoading: initialLoading = false }) {
  const [toggles, setToggles] = useState(INITIAL_TOGGLES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadPrefs() {
      try {
        const { data } = await getNotificationPreferences();
        if (data) {
          setToggles({
            sessionReminders: !!data.session_reminders,
            partnerInvites: !!data.study_partner_invites,
            aiCoach: !!data.ai_coach_suggestions,
            newMessages: !!data.new_messages,
            roomInvites: !!data.room_invites,
            weeklyDigest: !!data.weekly_progress_summary,
            productUpdates: !!data.product_updates,
          });
        }
      } catch (e) {
        console.error('[NotificationSettingsSection] load error:', e);
      } finally {
        setLoading(false);
      }
    }
    loadPrefs();
  }, []);

  const set = (key) => async (val) => {
    const prev = toggles[key];
    setToggles(t => ({ ...t, [key]: val }));
    const dbField = KEY_MAPPING[key];
    if (dbField) {
      try {
        const result = await updateNotificationPreferences({ [dbField]: val });
        if (result?.error) {
          setToggles(t => ({ ...t, [key]: prev }));
          showToast?.('Failed to update preference', 'error');
          return;
        }
        showToast?.('Notification preferences saved', 'success');
      } catch (e) {
        console.error('[NotificationSettingsSection] update error:', e);
        setToggles(t => ({ ...t, [key]: prev }));
        showToast?.('Failed to update preference', 'error');
      }
    }
  };

  const isLoading = initialLoading || loading;

  if (isLoading) {
    return (
      <section aria-label="Notification settings loading">
        <div className="h-5 w-32 bg-[#2A2D33]/60 animate-pulse rounded mb-6" />
        <div className="space-y-8">
          {[1, 2, 3].map((group) => (
            <div key={group}>
              <div className="h-3 w-20 bg-[#2A2D33]/60 animate-pulse rounded mb-3" />
              <div className="w-full h-24 bg-[#2A2D33]/40 animate-pulse rounded-xl" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Notification settings">
      <h2 className="text-sm font-bold text-[#FDFDFD] mb-5">Notifications</h2>

      {/* ── Study Activity ── */}
      <GroupLabel>Study Activity</GroupLabel>
      <div className="rounded-xl border border-[#2A2D33] overflow-hidden bg-[#1D1D22] divide-y divide-[#2A2D33]/50">
        <div className="px-4">
          <ToggleRow
            id="notif-session-reminders"
            label="Session reminders"
            description="Get notified before your scheduled study sessions start"
            checked={toggles.sessionReminders}
            onCheckedChange={set('sessionReminders')}
          />
        </div>
        <div className="px-4">
          <ToggleRow
            id="notif-partner-invites"
            label="Study partner invites"
            description="Receive notifications when someone invites you to study"
            checked={toggles.partnerInvites}
            onCheckedChange={set('partnerInvites')}
          />
        </div>
        <div className="px-4">
          <ToggleRow
            id="notif-ai-coach"
            label="AI Coach suggestions"
            description="Let the AI Coach recommend sessions based on your study gaps"
            checked={toggles.aiCoach}
            onCheckedChange={set('aiCoach')}
            labelIcon={
              <Sparkles className="w-3 h-3" style={{ color: '#8B5CF6' }} />
            }
          />
        </div>
      </div>

      {/* ── Community ── */}
      <GroupLabel>Community</GroupLabel>
      <div className="rounded-xl border border-[#2A2D33] overflow-hidden bg-[#1D1D22] divide-y divide-[#2A2D33]/50">
        <div className="px-4">
          <ToggleRow
            id="notif-new-messages"
            label="New messages"
            description="Notifications for chat messages in your study rooms"
            checked={toggles.newMessages}
            onCheckedChange={set('newMessages')}
          />
        </div>
        <div className="px-4">
          <ToggleRow
            id="notif-room-invites"
            label="Room invites"
            description="Be notified when you're invited to a new study room"
            checked={toggles.roomInvites}
            onCheckedChange={set('roomInvites')}
          />
        </div>
      </div>

      {/* ── Email Digest ── */}
      <GroupLabel>Email Digest</GroupLabel>
      <div className="rounded-xl border border-[#2A2D33] overflow-hidden bg-[#1D1D22] divide-y divide-[#2A2D33]/50">
        <div className="px-4">
          <ToggleRow
            id="notif-weekly-digest"
            label="Weekly progress summary"
            description="A weekly email with your study stats and highlights"
            checked={toggles.weeklyDigest}
            onCheckedChange={set('weeklyDigest')}
          />
        </div>
        <div className="px-4">
          <ToggleRow
            id="notif-product-updates"
            label="Product updates & tips"
            description="Occasional emails about new features and study tips"
            checked={toggles.productUpdates}
            onCheckedChange={set('productUpdates')}
          />
        </div>
      </div>

      <p className="text-[9px] text-[#737171] mt-5 leading-relaxed">
        Changes save automatically. Email digest settings may take up to 24 hours to take effect.
      </p>
    </section>
  );
}
