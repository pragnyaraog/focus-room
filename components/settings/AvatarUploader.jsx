"use client";

import React, { useRef, useState } from 'react';
import { Camera, X, Check, Loader2, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { uploadAvatar } from '@/lib/supabase/queries/profile';


export default function AvatarUploader({ currentAvatar = null, name = '', userId = null, onSave }) {

  const fileRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreview(url);
    setError('');
  };

  const handleSave = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError('');

    const supabase = createClient();
    let targetUserId = userId;
    if (!targetUserId) {
      const { data: { user } } = await supabase.auth.getUser();
      targetUserId = user?.id;
    }

    if (!targetUserId) {
      setUploading(false);
      setError('User not authenticated.');
      return;
    }

    const { data, error: uploadErr } = await uploadAvatar(supabase, targetUserId, selectedFile);

    setUploading(false);

    if (uploadErr) {
      setError(uploadErr.message || 'Failed to upload photo.');
      return;
    }

    const newPublicUrl = data?.publicUrl;
    if (newPublicUrl) {
      onSave?.(newPublicUrl);
      setPreview(null);
      setSelectedFile(null);
    }
  };

  const handleCancel = () => {
    setPreview(null);
    setSelectedFile(null);
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const avatarSrc = preview || currentAvatar;

  const initials = name
    ? name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : '?';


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
            {initials}
          </div>
        )}

        {/* Camera overlay button */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="absolute bottom-0 right-0 w-7 h-7 flex items-center justify-center rounded-full bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] border-2 border-[#1D1D22] transition-colors duration-150 shadow-md disabled:opacity-50"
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
            disabled={uploading}
            className="flex items-center gap-1 text-[11px] font-semibold text-[#22C55E] hover:text-[#22C55E]/80 transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            )}
            {uploading ? 'Uploading…' : 'Save photo'}
          </button>
          <span className="text-[#2A2D33]">·</span>
          <button
            type="button"
            onClick={handleCancel}
            disabled={uploading}
            className="text-[11px] font-semibold text-[#737171] hover:text-[#FDFDFD] transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#C15B4E] font-semibold">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}

