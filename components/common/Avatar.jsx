import React from 'react';

export default function Avatar({ name = '', colorClass = 'from-gray-500 to-gray-700', online = false, size = 'md' }) {
  const sizeClasses = {
    md: 'w-12 h-12 text-sm',
    lg: 'w-20 h-20 text-xl font-bold',
  };

  // Get initials: first letters of first and last name
  const getInitials = (fullName) => {
    if (!fullName) return '';
    const cleanName = fullName.trim();
    if (!cleanName) return '';
    const parts = cleanName.split(/\s+/);
    if (parts.length === 1) {
      return parts[0].substring(0, 2).toUpperCase();
    }
    const firstInitial = parts[0].charAt(0);
    const lastInitial = parts[parts.length - 1].charAt(0);
    return `${firstInitial}${lastInitial}`.toUpperCase();
  };

  const initials = getInitials(name);

  // Online status indicator ring and sizing matching the avatar size
  const dotSizeClass = size === 'lg' ? 'h-4 w-4 ring-2' : 'h-3.5 w-3.5 ring-2';

  return (
    <div className="relative shrink-0 select-none">
      <div
        className={`rounded-full bg-gradient-to-br ${colorClass} flex items-center justify-center font-bold text-[#FDFDFD] border border-[#2A2D33] ${sizeClasses[size] || sizeClasses.md}`}
      >
        {initials}
      </div>
      {online && (
        <span
          className={`absolute bottom-0 right-0 rounded-full bg-[#22C55E] ring-[#1D1D22] ${dotSizeClass}`}
          style={{ transform: 'translate(10%, 10%)' }}
        />
      )}
    </div>
  );
}
