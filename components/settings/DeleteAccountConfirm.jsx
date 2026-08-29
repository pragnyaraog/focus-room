import React, { useState } from 'react';
import {
  Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { deleteAccount } from '@/app/actions/security';

const CONFIRM_PHRASE = 'DELETE';

export default function DeleteAccountConfirm({ open, onOpenChange }) {
  const [inputVal, setInputVal] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const confirmed = inputVal === CONFIRM_PHRASE;

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      const { error: resErr } = await deleteAccount();
      if (resErr) {
        setError(resErr.message || 'Failed to delete account.');
        setDeleting(false);
      } else {
        window.location.href = '/login';
      }
    } catch (err) {
      setError('An error occurred while deleting account.');
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setInputVal(''); }}>
      <DialogHeader>
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[#C15B4E]/15">
            <AlertTriangle className="w-4 h-4 text-[#C15B4E]" />
          </div>
          <DialogTitle className="text-[#FDFDFD]">Delete your account?</DialogTitle>
        </div>
        <DialogDescription className="text-[#9E9B9A] text-xs leading-relaxed">
          This will permanently delete your account, all your study rooms, notes, and data.
          <span className="font-semibold text-[#FDFDFD]"> This action cannot be undone.</span>
        </DialogDescription>
      </DialogHeader>

      <div className="my-4 space-y-3">
        <p className="text-[11px] text-[#737171]">
          To confirm, type <span className="font-mono font-bold text-[#C15B4E]">DELETE</span> in the box below.
        </p>
        <input
          type="text"
          value={inputVal}
          onChange={e => setInputVal(e.target.value)}
          placeholder="Type DELETE to confirm"
          className="w-full bg-[#0D0F12] border border-[#2A2D33] rounded-lg px-3 py-2 text-xs text-[#FDFDFD] placeholder-[#737171] focus:outline-none focus:border-[#C15B4E] transition-colors font-mono"
          aria-label="Type DELETE to confirm account deletion"
          autoComplete="off"
          spellCheck="false"
        />
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          onClick={() => { onOpenChange(false); setInputVal(''); }}
          className="text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]"
        >
          Cancel
        </Button>
        <Button
          type="button"
          disabled={!confirmed}
          onClick={handleDelete}
          className="bg-[#C15B4E] hover:bg-[#C15B4E]/90 text-white font-semibold disabled:opacity-30 transition-all"
        >
          Delete Account
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
