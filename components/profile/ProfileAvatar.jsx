'use client';

import React, { useState } from 'react';

export function initialsFor(name = '') {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  return words.length > 1
    ? `${words[0][0]}${words.at(-1)[0]}`.toUpperCase()
    : words[0].slice(0, 2).toUpperCase();
}

export default function ProfileAvatar({ src, name = '', className = '', alt, ...props }) {
  const [failedSrc, setFailedSrc] = useState('');
  const showImage = Boolean(src && failedSrc !== src);
  return showImage ? (
    <img {...props} src={src} alt={alt ?? name ?? 'Profile'} className={className} onError={() => setFailedSrc(src)} />
  ) : (
    <div {...props} role="img" aria-label={alt ?? `${name || 'Profile'} initials`} className={`${className} flex items-center justify-center bg-gradient-to-br from-[#B36357] to-[#6366F1] text-[#FDFDFD] font-bold`}>
      {initialsFor(name)}
    </div>
  );
}
