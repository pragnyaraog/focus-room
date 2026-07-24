"use client";

import React, { useState, useCallback } from "react";
import { X, Copy, Check, RefreshCw, Sparkles, AlertCircle, Loader2 } from "lucide-react";
import { createPortal } from "react-dom";

/**
 * Renders a markdown summary with proper formatting.
 * Supports headings, bold, bullet lists, numbered lists, and fenced code blocks.
 */
function MarkdownRenderer({ markdown }) {
  const lines = markdown.split("\n");
  const elements = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      elements.push(
        <pre key={key++} className="bg-[#0D0F12] border border-[#2A2D33] rounded-lg p-3 my-3 overflow-x-auto">
          <code className="text-[#e2e8f0] text-xs font-mono leading-relaxed">
            {codeLines.join("\n")}
          </code>
        </pre>
      );
      i++;
      continue;
    }

    // H1
    if (line.startsWith("# ")) {
      elements.push(
        <h1 key={key++} className="text-lg font-bold text-[#FDFDFD] mt-5 mb-2 first:mt-0">
          {renderInline(line.slice(2))}
        </h1>
      );
      i++;
      continue;
    }

    // H2
    if (line.startsWith("## ")) {
      elements.push(
        <h2 key={key++} className="text-sm font-semibold text-[#c4b5fd] mt-4 mb-1.5 uppercase tracking-wide">
          {renderInline(line.slice(3))}
        </h2>
      );
      i++;
      continue;
    }

    // H3
    if (line.startsWith("### ")) {
      elements.push(
        <h3 key={key++} className="text-sm font-semibold text-[#a78bfa] mt-3 mb-1">
          {renderInline(line.slice(4))}
        </h3>
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (line.trim() === "---") {
      elements.push(<hr key={key++} className="border-[#2A2D33] my-3" />);
      i++;
      continue;
    }

    // Bullet list item (• or - or *)
    if (/^[•\-\*] /.test(line)) {
      const items = [];
      while (i < lines.length && /^[•\-\*] /.test(lines[i])) {
        items.push(
          <li key={i} className="text-[#d1d5db] text-xs leading-relaxed">
            {renderInline(lines[i].replace(/^[•\-\*] /, ""))}
          </li>
        );
        i++;
      }
      elements.push(
        <ul key={key++} className="list-disc list-inside space-y-1 my-2 pl-2">
          {items}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(
          <li key={i} className="text-[#d1d5db] text-xs leading-relaxed">
            {renderInline(lines[i].replace(/^\d+\. /, ""))}
          </li>
        );
        i++;
      }
      elements.push(
        <ol key={key++} className="list-decimal list-inside space-y-1 my-2 pl-2">
          {items}
        </ol>
      );
      continue;
    }

    // Empty line
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={key++} className="text-[#d1d5db] text-xs leading-relaxed my-1">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5">{elements}</div>;
}

/** Render inline markdown: bold, italic, inline code */
function renderInline(text) {
  const parts = [];
  // Split on bold (**text**), italic (*text*), inline code (`text`)
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g;
  let lastIndex = 0;
  let match;
  let k = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[0].startsWith("**")) {
      parts.push(<strong key={k++} className="text-[#FDFDFD] font-semibold">{match[2]}</strong>);
    } else if (match[0].startsWith("*")) {
      parts.push(<em key={k++} className="text-[#c4b5fd]">{match[3]}</em>);
    } else {
      parts.push(
        <code key={k++} className="px-1 py-0.5 bg-[#0D0F12] border border-[#2A2D33] rounded text-[#e2e8f0] text-[10px] font-mono">
          {match[4]}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length === 1 && typeof parts[0] === "string" ? parts[0] : parts;
}

/**
 * Modal panel that shows a generated AI summary with loading, error, and copy states.
 *
 * @param {Object}   props
 * @param {boolean}  props.open
 * @param {Function} props.onClose
 * @param {boolean}  props.isLoading
 * @param {string}   props.summary   - Markdown string
 * @param {string}   props.error     - Error message if failed
 * @param {Function} props.onRetry
 */
export default function SummaryModal({ open, onClose, isLoading, summary, error, onRetry }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: select text
    }
  }, [summary]);

  if (!open) return null;

  const modal = (
    <div className="fixed inset-0 z-[200] flex items-start justify-end pointer-events-none">
      {/* Backdrop — only active when clicking outside */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm pointer-events-auto"
        onClick={onClose}
      />

      {/* Side panel */}
      <div
        className="
          relative pointer-events-auto
          h-full w-full max-w-[440px]
          bg-[#14161A] border-l border-[#2A2D33]
          flex flex-col shadow-2xl
          animate-in slide-in-from-right duration-200
        "
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2A2D33] shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
            <span className="text-sm font-semibold text-[#FDFDFD]">AI Summary</span>
          </div>
          <div className="flex items-center gap-2">
            {summary && !isLoading && (
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A2D33] bg-transparent hover:bg-white/[0.04] text-[#9E9B9A] hover:text-[#FDFDFD] text-[11px] font-medium transition-all"
                title="Copy summary to clipboard"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                    <span className="text-[#22C55E]">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#737171] hover:text-[#FDFDFD] hover:bg-white/[0.04] transition-colors"
              aria-label="Close summary panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">

          {/* Loading state */}
          {isLoading && (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-center py-16">
              <div className="w-10 h-10 rounded-full bg-[#8B5CF6]/10 border border-[#8B5CF6]/20 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-[#8B5CF6] animate-spin" />
              </div>
              <div>
                <p className="text-sm font-medium text-[#FDFDFD] mb-1">Generating Summary</p>
                <p className="text-xs text-[#737171]">Analysing your notes with Gemini AI…</p>
              </div>
              <div className="flex gap-1 mt-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#8B5CF6] animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#8B5CF6] animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#8B5CF6] animate-bounce" />
              </div>
            </div>
          )}

          {/* Error state */}
          {!isLoading && error && (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-center py-16">
              <div className="w-10 h-10 rounded-full bg-[#C15B4E]/10 border border-[#C15B4E]/20 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-[#C15B4E]" />
              </div>
              <div>
                <p className="text-sm font-medium text-[#FDFDFD] mb-1">Summary Failed</p>
                <p className="text-xs text-[#9E9B9A] max-w-[280px] leading-relaxed">{error}</p>
              </div>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/5 hover:bg-[#8B5CF6]/15 text-[#8B5CF6] hover:text-[#a78bfa] text-xs font-semibold transition-all"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Summary content */}
          {!isLoading && !error && summary && (
            <div className="pb-6">
              <MarkdownRenderer markdown={summary} />
            </div>
          )}

          {/* Empty — should not normally show but just in case */}
          {!isLoading && !error && !summary && (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-16">
              <Sparkles className="w-8 h-8 text-[#2A2D33]" />
              <p className="text-xs text-[#737171]">No summary available.</p>
            </div>
          )}
        </div>

        {/* Footer hint */}
        {summary && !isLoading && (
          <div className="px-5 py-3 border-t border-[#2A2D33] shrink-0">
            <p className="text-[10px] text-[#4b5563] text-center">
              Generated by Gemini AI · Not a substitute for reading your notes
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modal, document.body)
    : null;
}
