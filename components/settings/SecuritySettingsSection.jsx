"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import ToggleRow from './ToggleRow';
import ChangePasswordModal from './ChangePasswordModal';
import DangerZone from './DangerZone';
import { Monitor, Smartphone, Check, LogOut } from 'lucide-react';

const MOCK_SESSIONS = [
  {
    id: 's1',
    device: 'Chrome on macOS',
    location: 'Hyderabad, IN',
    icon: Monitor,
    current: true,
    lastActive: null,
  },
  {
    id: 's2',
    device: 'Safari on iPhone',
    location: 'Mumbai, IN',
    icon: Smartphone,
    current: false,
    lastActive: '2 days ago',
  },
];

export default function SecuritySettingsSection({ showToast, isLoading = false }) {
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [sessions, setSessions] = useState(MOCK_SESSIONS);

  const handleLogoutSession = (id) => {
    setSessions(prev => prev.filter(s => s.id !== id));
    showToast?.('Session logged out', 'success');
  };

  if (isLoading) {
    return (
      <section aria-label="Security settings loading">
        <div className="h-5 w-24 bg-[#2A2D33]/60 animate-pulse rounded mb-6" />
        <div className="space-y-6">
          <div className="w-full h-32 bg-[#2A2D33]/40 animate-pulse rounded-xl" />
          <div className="space-y-3">
            <div className="h-4 w-32 bg-[#2A2D33]/60 animate-pulse rounded mb-4" />
            <div className="w-full h-16 bg-[#2A2D33]/40 animate-pulse rounded-xl" />
            <div className="w-full h-16 bg-[#2A2D33]/40 animate-pulse rounded-xl" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Security settings">
      <h2 className="text-sm font-bold text-[#FDFDFD] mb-6">Security</h2>

      {/* Card wrapper */}
      <div className="space-y-px rounded-xl border border-[#2A2D33] overflow-hidden">
        {/* ── Password ── */}
        <div className="flex items-center justify-between gap-4 px-4 py-4 bg-[#1D1D22]">
          <div className="flex flex-col min-w-0">
            <p className="text-xs font-semibold text-[#FDFDFD]">Password</p>
            <p className="text-[10px] text-[#737171] mt-0.5">Last changed 3 months ago</p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setPwModalOpen(true)}
            className="shrink-0 border-[#2A2D33] text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04] text-[11px] font-semibold h-8 px-3"
          >
            Change Password
          </Button>
        </div>

        {/* Divider */}
        <div className="h-px bg-[#2A2D33]" />

        {/* ── 2FA ── */}
        <div className="px-4 py-2 bg-[#1D1D22]">
          <ToggleRow
            id="sec-2fa"
            label="Two-Factor Authentication"
            description="Add an extra layer of security to your account"
            checked={twoFAEnabled}
            onCheckedChange={(v) => {
              setTwoFAEnabled(v);
              showToast?.(v ? '2FA enabled' : '2FA disabled', 'success');
            }}
          />
          {twoFAEnabled && (
            <p className="text-[10px] font-semibold text-[#22C55E] pb-2">
              Enabled — your account is extra secure.
            </p>
          )}
        </div>
      </div>

      {/* ── Active Sessions ── */}
      <div className="mt-6">
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#737171] mb-3">Active Sessions</h3>
        <div className="space-y-2">
          {sessions.map(session => {
            const Icon = session.icon;
            return (
              <div
                key={session.id}
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#1D1D22] border border-[#2A2D33]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#0D0F12] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#737171]" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <p className="text-xs font-semibold text-[#FDFDFD] truncate">{session.device}</p>
                    <p className="text-[10px] text-[#737171]">{session.location}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {session.current ? (
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded-full">
                      <Check className="w-3 h-3 stroke-[2.5]" />
                      Current
                    </span>
                  ) : (
                    <>
                      <span className="text-[10px] text-[#737171]">Last active {session.lastActive}</span>
                      <button
                        type="button"
                        onClick={() => handleLogoutSession(session.id)}
                        className="text-[10px] font-semibold text-[#C15B4E] hover:text-[#C15B4E]/80 transition-colors"
                      >
                        Log out
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {sessions.length === 0 && (
            <p className="text-[11px] text-[#737171] italic px-1">No other active sessions.</p>
          )}
        </div>
      </div>

      {/* Password modal */}
      <ChangePasswordModal
        open={pwModalOpen}
        onOpenChange={setPwModalOpen}
        onSuccess={() => showToast?.('Password updated', 'success')}
      />

      {/* Danger zone */}
      <DangerZone />
    </section>
  );
}
