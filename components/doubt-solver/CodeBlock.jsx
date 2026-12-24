"use client";

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export default function CodeBlock({ code = '', language = 'text' }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error('Failed to copy text', err);
    }
  };

  const highlightCode = (rawCode) => rawCode.split(/(\/\/[^\n]*|\b(?:const|let|function|return|import|export|class|def|from|if|else|for|while)\b|\b\d+(?:\.\d+)?\b)/g)
    .map((part, index) => index % 2 === 0 ? part
      : <span key={index} className={part.startsWith('//') ? 'text-[#737171]' : 'text-[#D98B7D]'}>{part}</span>);

  return (
    <div className="relative group rounded-xl border border-[#2A2D33] bg-[#151517] overflow-hidden my-3">
      {/* Code Header Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#0D0F12]/60 border-b border-[#2A2D33]/40 text-[10px] text-[#737171] font-semibold uppercase tracking-wider select-none">
        <span>{language}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 p-1 rounded hover:bg-[#2A2D33]/50 hover:text-[#FDFDFD] transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
          aria-label={copied ? 'Code copied' : 'Copy code to clipboard'}
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#22C55E]" />
              <span className="text-[#22C55E]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code Pre Area */}
      <pre className="p-4 overflow-x-auto text-[11px] font-mono text-[#9E9B9A] leading-relaxed select-text">
        <code>{highlightCode(code)}</code>
      </pre>
    </div>
  );
}
