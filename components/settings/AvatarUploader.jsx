"use client";

import React, { useRef, useState } from 'react';
import { Camera, X, Check } from 'lucide-react';

const MOCK_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80';
const INITIALS = 'AM';

export default function AvatarUploader({ currentAvatar = MOCK_AVATAR, name = 'Aarav Mehta', onSave }) {
  const fileRef = useRef(null);
  const [preview, setPreview] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
  };

  const handleSave = () => {
    onSave?.(preview);
    setPreview(null);
  };

  const handleCancel = () => {
    setPreview(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const avatarSrc = preview || currentAvatar;

  return (
    <div className="flex flex-col items-start gap-3">
      <div className="relative shrink-0">
        {avatarSrc ? (
          <img
            src={avatarSrc}
            alt={name}
            className="w-24 h-24 rounded-full object-cover border-2 border-[#2A2D33]"
          />
        ) : (
          <div className="w-24 h-24 rounded-full flex items-center justify-center bg-gradient-to-br from-[#B36357] to-[#6366F1] text-[#FDFDFD] text-2xl font-bold border-2 border-[#2A2D33]">
            {INITIALS}
          </div>
        )}

        {/* Camera overlay button */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="absolute bottom-0 right-0 w-7 h-7 flex items-center justify-center rounded-full bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] border-2 border-[#1D1D22] transition-colors duration-150 shadow-md"
          aria-label="Change profile photo"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
          aria-label="Upload profile photo"
        />
      </div>

      {/* Save / Cancel when a preview is pending */}
      {preview && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1 text-[11px] font-semibold text-[#22C55E] hover:text-[#22C55E]/80 transition-colors"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            Save photo
          </button>
          <span className="text-[#2A2D33]">·</span>
          <button
            type="button"
            onClick={handleCancel}
            className="text-[11px] font-semibold text-[#737171] hover:text-[#FDFDFD] transition-colors"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
