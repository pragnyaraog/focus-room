"use client";

import React, { useState } from 'react';
import { Sparkles, ChevronRight, AlertCircle } from 'lucide-react';
import CodeBlock from './CodeBlock';
import GroundedAnswer from './GroundedAnswer';
import StreamingIndicator from './StreamingIndicator';
import MessageActionsRow from './MessageActionsRow';

export default function AiMessage({ message, onRegenerate }) {
  const [stepsOpen, setStepsOpen] = useState(message.showStepsByDefault || false);
  const { text = '', steps = [], isStreaming = false, isTyping = false, isError = false } = message;

  // Custom premium markdown/formula parser
  const renderFormattedText = (rawText) => {
    if (!rawText) return null;

    // Split by code fences
    const blocks = rawText.split('```');

    return blocks.map((block, idx) => {
      // Odd indexes are code blocks
      if (idx % 2 === 1) {
        const lines = block.split('\n');
        const language = lines[0].trim() || 'code';
        const codeContent = lines.slice(1).join('\n').trim();
        return <CodeBlock key={idx} code={codeContent} language={language} />;
      }

      // Even indexes are prose text
      const lines = block.split('\n');
      return (
        <div key={idx} className="space-y-2">
          {lines.map((line, lIdx) => {
            const trimmed = line.trim();
            if (!trimmed) return <div key={lIdx} className="h-2" />;

            // Headings
            if (trimmed.startsWith('### ')) {
              return (
                <h4 key={lIdx} className="text-xs font-bold text-[#FDFDFD] mt-3 mb-1 uppercase tracking-wider">
                  {trimmed.replace('### ', '')}
                </h4>
              );
            }
            if (trimmed.startsWith('## ')) {
              return (
                <h3 key={lIdx} className="text-sm font-bold text-[#FDFDFD] mt-4 mb-2">
                  {trimmed.replace('## ', '')}
                </h3>
              );
            }

            // Bullet Lists
            if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
              const listContent = trimmed.substring(2);
              return (
                <ul key={lIdx} className="list-disc list-inside pl-4 text-xs text-[#9E9B9A] space-y-1">
                  <li>{parseInlineStyles(listContent)}</li>
                </ul>
              );
            }

            // Numbered Lists
            if (/^\d+\.\s/.test(trimmed)) {
              const match = trimmed.match(/^(\d+)\.\s(.*)/);
              const num = match[1];
              const listContent = match[2];
              return (
                <ol key={lIdx} className="list-decimal list-inside pl-4 text-xs text-[#9E9B9A] space-y-1">
                  <li>{parseInlineStyles(listContent)}</li>
                </ol>
              );
            }

            // Default Paragraph
            return (
              <p key={lIdx} className="text-xs leading-relaxed text-[#9E9B9A]">
                {parseInlineStyles(line)}
                {isStreaming && idx === blocks.length - 1 && lIdx === lines.length - 1 && (
                  <StreamingIndicator />
                )}
              </p>
            );
          })}
        </div>
      );
    });
  };

  // Render the legacy Markdown subset as React text and elements.
  const parseInlineStyles = (line) => line.split(/(\$[^$]+\$|\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g)
    .map((part, index) => {
      if (index % 2 === 0) return part;
      if (part.startsWith('$')) return <code key={index} className="rounded bg-[#8B5CF6]/10 px-1">{part.slice(1, -1)}</code>;
      if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
      return <em key={index}>{part.slice(1, -1)}</em>;
    });

  // Typing loading animation
  if (isTyping) {
    return (
      <div className="flex gap-4 group justify-start select-none">
        {/* Sparkle Icon Column */}
        <div className="shrink-0 w-8">
          <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[#8B5CF6]/15 border border-[#8B5CF6]/20">
            <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
          </div>
        </div>

        {/* Typing Bubbles */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1 text-[11px] font-bold text-[#8B5CF6]">
            <span>AI Assistant</span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#8B5CF6]/[0.03] border border-[#8B5CF6]/10 rounded-xl rounded-tl-none p-4 w-20">
            <span className="h-1.5 w-1.5 bg-[#8B5CF6] rounded-full animate-[bounce_0.8s_infinite]" />
            <span className="h-1.5 w-1.5 bg-[#8B5CF6] rounded-full animate-[bounce_0.8s_infinite_0.2s]" />
            <span className="h-1.5 w-1.5 bg-[#8B5CF6] rounded-full animate-[bounce_0.8s_infinite_0.4s]" />
          </div>
        </div>
      </div>
    );
  }

  // Error boundary response style
  if (isError) {
    return (
      <div className="flex gap-4 group justify-start select-none">
        <div className="shrink-0 w-8">
          <div className="w-8 h-8 rounded-full flex items-center justify-center bg-red-950/20 border border-red-500/20">
            <AlertCircle className="h-4 w-4 text-red-500 animate-pulse" />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1 text-[11px] font-bold text-red-400">
            <span>System Error</span>
          </div>
          <div className="bg-red-950/10 border border-red-500/20 rounded-xl rounded-tl-none p-4 max-w-[640px] text-xs">
            <p className="text-[#9E9B9A] mb-3 leading-relaxed">
              {text || 'Could not answer this question. Please try again.'}
            </p>
            {onRegenerate && (
              <button
                onClick={onRegenerate}
                className="text-xs font-semibold text-[#B36357] hover:text-[#C96C5E] underline cursor-pointer outline-none"
              >
                Try again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-4 group justify-start">
      {/* Sparkle Icon Column */}
      <div className="shrink-0 w-8 select-none">
        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[#8B5CF6]/15 border border-[#8B5CF6]/20">
          <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
        </div>
      </div>

      {/* Main Response Area */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-1 text-[11px] font-bold text-[#8B5CF6] select-none">
          <span>AI Assistant</span>
        </div>

        <div className="bg-[#8B5CF6]/[0.02] border-l-2 border-[#8B5CF6]/40 rounded-r-xl p-4 max-w-[640px]">
          {/* Formatted body */}
          {message.grounding
            ? <GroundedAnswer key={message.answerRevision} message={message} />
            : <div className="space-y-3">{renderFormattedText(text)}</div>}

          {/* Collapsible steps section */}
          {steps && steps.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#2A2D33]/40">
              <button
                onClick={() => setStepsOpen(!stepsOpen)}
                className="flex items-center gap-1.5 text-[10px] font-bold text-[#8B5CF6] hover:text-[#a78bfa] transition uppercase tracking-wider outline-none"
              >
                <ChevronRight
                  className={`h-3.5 w-3.5 transform transition-transform duration-200 ${
                    stepsOpen ? 'rotate-90' : ''
                  }`}
                />
                {stepsOpen ? 'Hide step-by-step derivation' : 'Show step-by-step derivation'}
              </button>

              {stepsOpen && (
                <div className="mt-3 pl-3 border-l border-[#8B5CF6]/20 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
                  {steps.map((step, sIdx) => (
                    <div key={sIdx} className="space-y-1">
                      <div className="text-[10px] font-bold text-[#737171] uppercase tracking-wider">
                        Step {sIdx + 1}
                      </div>
                      <p className="text-xs leading-relaxed text-[#9E9B9A]">
                        {parseInlineStyles(step)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {message.notice && <p role="status" className="mt-3 text-xs text-slate-300">{message.notice}</p>}
          {/* Action Hover utilities */}
          {!isStreaming && (
            <MessageActionsRow messageText={text} onRegenerate={onRegenerate} />
          )}
        </div>
      </div>
    </div>
  );
}
