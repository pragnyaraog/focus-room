import React from 'react';
import { FileText } from 'lucide-react';

export default function CitationChip({ filename = 'document.pdf', page }) {
  const pageText = page ? ` · p. ${page}` : '';
  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2D33] bg-[#1D1D22]/60 px-3 py-1.5 text-[10px] font-semibold text-[#9E9B9A] select-none hover:border-[#3A3D43] transition duration-150"
      title={`Reference source: ${filename}${pageText}`}
    >
      <FileText className="h-3.5 w-3.5 text-[#B36357]" />
      <span className="truncate max-w-[180px] sm:max-w-xs">{filename}{pageText}</span>
    </div>
  );
}
