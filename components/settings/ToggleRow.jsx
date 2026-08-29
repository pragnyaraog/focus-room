"use client";

import React, { useState, useEffect } from 'react';
import { Switch } from '@/components/ui/switch';
import { Check } from 'lucide-react';

export default function ToggleRow({
  label,
  description,
  checked,
  onCheckedChange,
  id,
  labelIcon = null,
}) {
  const [savedFlash, setSavedFlash] = useState(false);

  const handleChange = (val) => {
    onCheckedChange(val);
    setSavedFlash(true);
    const t = setTimeout(() => setSavedFlash(false), 1500);
    return () => clearTimeout(t);
  };

  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      {/* Left: label + description */}
      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-1.5">
          {labelIcon && <span className="shrink-0">{labelIcon}</span>}
          <label
            htmlFor={id}
            className="text-xs font-semibold text-[#FDFDFD] cursor-pointer select-none"
          >
            {label}
          </label>
          {savedFlash && (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-[#22C55E] animate-in fade-in duration-150">
              <Check className="w-3 h-3 stroke-[2.5]" />
              Saved
            </span>
          )}
        </div>
        {description && (
          <p className="text-[10px] text-[#737171] mt-0.5 leading-relaxed">{description}</p>
        )}
      </div>

      {/* Right: switch */}
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={handleChange}
      />
    </div>
  );
}
