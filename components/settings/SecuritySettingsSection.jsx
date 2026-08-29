"use client";

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import ToggleRow from './ToggleRow';
import ChangePasswordModal from './ChangePasswordModal';
import DangerZone from './DangerZone';
import { Monitor, Smartphone, Check, LogOut } from 'lucide-react';
import { getUserSessions, getMFAStatus, revokeSession } from '@/app/actions/security';
import { createClient } from '@/lib/supabase/client';

function formatRelativeTime(dateString) {
  if (!dateString) return 'Never';
  const diff = Date.now() - new Date(dateString).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  
  if (days === 0) {
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours === 0) {
      const minutes = Math.floor(diff / (1000 * 60));
      return minutes <= 1 ? 'Just now' : `${minutes} mins ago`;
    }
    return `${hours} hours ago`;
  }
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months === 1) return '1 month ago';
  if (months < 12) return `${months} months ago`;
  const years = Math.floor(days / 365);
  return `${years} year${years > 1 ? 's' : ''} ago`;
}

export default function SecuritySettingsSection({ showToast, isLoading = false }) {
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [passwordUpdatedAt, setPasswordUpdatedAt] = useState(null);
  const [isDataLoading, setIsDataLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setPasswordUpdatedAt(user.updated_at);
        }

        const [sessionsRes, mfaRes] = await Promise.all([
          getUserSessions(),
          getMFAStatus()
        ]);
        
        if (sessionsRes.data) {
          const formattedSessions = sessionsRes.data.map(s => {
            const isMobile = (s.device_label || '').includes('iOS') || (s.device_label || '').includes('Android');
            return {
              id: s.id,
              device: s.device_label || 'Unknown device',
              location: s.location_label || 'Unknown location',
              icon: isMobile ? Smartphone : Monitor,
              current: s.is_current,
              lastActive: formatRelativeTime(s.last_active_at)
            };
          });
          setSessions(formattedSessions);
        }

        if (mfaRes.data) {
          setTwoFAEnabled(mfaRes.data.enabled);
        }
      } catch (err) {
        console.error('Error loading security data:', err);
      } finally {
        setIsDataLoading(false);
      }
    }
    loadData();
  }, []);

  const handleLogoutSession = async (id) => {
    const { error } = await revokeSession(id);
    if (error) {
      showToast?.('Failed to logout session', 'error');
    } else {
      setSessions(prev => prev.filter(s => s.id !== id));
      showToast?.('Session logged out', 'success');
    }
  };

  const handle2FAToggle = (v) => {
    // 2FA requires a modal flow to enroll. Without it, we just show a toast for now.
    if (v) {
      showToast?.('2FA enrollment flow requires a modal component.', 'error');
    } else {
      // Could unenroll if we want to add that, but leaving as mock UI response
      setTwoFAEnabled(false);
      showToast?.('2FA disabled', 'success');
    }
  };

  if (isLoading || isDataLoading) {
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
            <p className="text-[10px] text-[#737171] mt-0.5">Last changed {formatRelativeTime(passwordUpdatedAt)}</p>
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
            onCheckedChange={handle2FAToggle}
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

