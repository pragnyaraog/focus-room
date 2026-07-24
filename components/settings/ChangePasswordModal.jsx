"use client";

import React, { useState } from 'react';
import {
  Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Eye, EyeOff, Check } from 'lucide-react';
import { changePassword } from '@/app/actions/security';

function PasswordField({ label, id, value, onChange, placeholder = '••••••••' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-[10px] font-bold text-[#737171] uppercase tracking-wider block">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 pr-10 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#B36357] transition-colors"
        />
        <button
          type="button"
          onClick={() => setShow(v => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737171] hover:text-[#FDFDFD] transition-colors"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}

function StrengthMeter({ password }) {
  const score = (() => {
    if (!password) return 0;
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[0-9!@#$%^&*]/.test(password)) s++;
    return s;
  })();

  const labels = ['', 'Weak', 'Fair', 'Strong'];
  const colors = ['', '#C15B4E', '#D9A441', '#22C55E'];

  if (!password) return null;

  return (
    <div className="space-y-1">
      <div className="flex gap-1">
        {[1, 2, 3].map(i => (
          <div
            key={i}
            className="flex-1 h-1 rounded-full transition-all duration-300"
            style={{ backgroundColor: i <= score ? colors[score] : '#2A2D33' }}
          />
        ))}
      </div>
      <p className="text-[10px] font-semibold" style={{ color: colors[score] || '#737171' }}>
        {labels[score] || ''}
      </p>
    </div>
  );
}

export default function ChangePasswordModal({ open, onOpenChange, onSuccess }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = current.length >= 6 && next.length >= 8 && next === confirm;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (next !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    if (next.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const { data, error: resError } = await changePassword(current, next);
      if (resError) {
        setError(resError.message || "Couldn't update password.");
      } else {
        onSuccess?.();
        onOpenChange(false);
        setCurrent(''); setNext(''); setConfirm('');
      }
    } catch (err) {
      setError('An unexpected error occurred.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Change Password</DialogTitle>
        <DialogDescription>
          Use a strong, unique password you don't use elsewhere.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 my-3">
        <PasswordField label="Current Password" id="cp-current" value={current} onChange={setCurrent} />
        <div className="space-y-2">
          <PasswordField label="New Password" id="cp-new" value={next} onChange={setNext} placeholder="Min. 8 characters" />
          <StrengthMeter password={next} />
        </div>
        <PasswordField label="Confirm New Password" id="cp-confirm" value={confirm} onChange={setConfirm} />

        {error && <p className="text-[11px] text-[#C15B4E] font-semibold">{error}</p>}

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!canSubmit || saving}
            className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold disabled:opacity-40 active:scale-[0.98] transition-all"
          >
            {saving ? 'Updating…' : 'Update Password'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
