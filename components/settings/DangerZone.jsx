"use client";

import React, { useState } from 'react';
import DeleteAccountConfirm from './DeleteAccountConfirm';
import { Trash2 } from 'lucide-react';

export default function DangerZone() {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="mt-10 pt-8 border-t border-[#2A2D33]">
      <h3 className="text-xs font-bold uppercase tracking-widest text-[#737171] mb-4">Danger Zone</h3>

      <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#C15B4E]/30 bg-[#C15B4E]/5">
        <div className="flex flex-col min-w-0">
          <p className="text-xs font-semibold text-[#FDFDFD]">Delete Account</p>
          <p className="text-[10px] text-[#737171] mt-0.5">
            Permanently remove your account and all associated data. This cannot be undone.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDeleteOpen(true)}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C15B4E] text-[#C15B4E] text-[11px] font-semibold hover:bg-[#C15B4E]/10 transition-colors duration-150"
        >
          <Trash2 className="w-3 h-3" />
          Delete Account
        </button>
      </div>

      <DeleteAccountConfirm open={deleteOpen} onOpenChange={setDeleteOpen} />
    </div>
  );
}
