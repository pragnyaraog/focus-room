'use client';

import React, { useId, useState } from 'react';
import { getDoubtCitation } from '@/app/actions/doubt-solver';

const labels = {
  document_grounded: 'Document evidence',
  partially_grounded: 'Document evidence and general knowledge',
  general_knowledge: 'General knowledge',
  insufficient_evidence: 'Insufficient evidence',
};

export default function GroundedAnswer({ message }) {
  const panel = useId();
  const [source, setSource] = useState(null);
  const positions = Array.from({ length: message.citationCount || 0 }, (_, i) => i + 1);

  async function toggle(position) {
    if (source?.position === position && source.status !== 'error') {
      setSource(null);
      return;
    }
    const pending = { position, status: 'loading' };
    setSource(pending);
    let result;
    try { result = await getDoubtCitation(message.id, message.answerRevision, position); }
    catch { result = { status: 'error' }; }
    setSource((current) => current === pending ? { ...result, position } : current);
  }

  function marker(position, inline = false) {
    return <button type="button" aria-expanded={source?.position === position} aria-controls={panel}
      aria-label={inline ? `Show source ${position}` : undefined} onClick={() => void toggle(position)}
      className={inline
        ? 'mx-0.5 rounded border border-[#8B5CF6]/30 px-1 align-super text-[10px] text-[#C4B5FD]'
        : 'rounded border border-white/15 px-2 py-1 text-xs text-[#C4B5FD]'}>
      {inline ? position : `Source ${position}`}
    </button>;
  }

  return <div className="min-w-0 space-y-3">
    <p className="text-[11px] font-semibold text-[#C4B5FD]">{labels[message.grounding]}</p>
    <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#E2DFE4]">
      {message.text.split(/\[\[(\d+)\]\]/g).map((part, index) =>
        <React.Fragment key={index}>
          {index % 2 === 1 ? (positions.includes(Number(part)) ? marker(Number(part), true) : null) : part}
        </React.Fragment>)}
    </p>
    {positions.length > 0 && <section aria-label="Sources" className="space-y-2 border-t border-white/10 pt-3">
      <h4 className="text-xs font-semibold text-[#FDFDFD]">Sources</h4>
      <div className="flex flex-wrap gap-2">
        {positions.map((position) => <React.Fragment key={position}>{marker(position)}</React.Fragment>)}
      </div>
      <div id={panel} hidden={!source} aria-live="polite">
        {source?.status === 'loading' && <p className="text-xs">Checking source access…</p>}
        {source?.status === 'unavailable' && <p className="text-xs">Source no longer available</p>}
        {source?.status === 'error' && <p className="text-xs">Could not load this source. Select it to try again.</p>}
        {source?.status === 'available' && <div className="rounded border border-white/10 bg-black/20 p-3 text-xs">
          <h5 className="break-words font-semibold text-[#FDFDFD]">{source.title}</h5>
          <p className="mt-1 text-[#9E9B9A]">{source.pageNumber === null
            ? `Text passage ${source.chunkIndex + 1}` : `Page ${source.pageNumber}`}</p>
          <blockquote className="mt-2 whitespace-pre-wrap break-words text-[#E2DFE4]">{source.excerpt}</blockquote>
        </div>}
      </div>
    </section>}
  </div>;
}
