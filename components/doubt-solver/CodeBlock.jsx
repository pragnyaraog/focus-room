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

  // Simple keyword syntax highlighting for cosmetic polish
  const highlightCode = (rawCode) => {
    const keywords = /\b(const|let|function|return|import|export|class|def|from|if|else|for|while|solid|hollow|derive|calculate)\b/g;
    const formulas = /\b(I|M|R|a|F|m|T)\b/g;
    const numbers = /\b(\d+(\.\d+)?)\b/g;
    const comments = /(\/\/.*)/g;

    let html = rawCode
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Highlight comments first
    html = html.replace(comments, '<span class="text-[#737171]">$1</span>');
    // Highlight numbers
    html = html.replace(numbers, '<span class="text-[#D98B7D] font-semibold">$1</span>');
    // Highlight keywords
    html = html.replace(keywords, '<span class="text-[#8B5CF6] font-bold">$1</span>');
    // Highlight formulas
    html = html.replace(formulas, '<span class="text-[#B36357] font-semibold">$1</span>');

    return <code dangerouslySetInnerHTML={{ __html: html }} />;
  };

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
        {highlightCode(code)}
      </pre>
    </div>
  );
}
