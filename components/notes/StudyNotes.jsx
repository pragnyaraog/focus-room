'use client';

import { useEffect, useRef, useState } from 'react';
import { BookOpenText, ChevronDown } from 'lucide-react';
import { generateStudyNote, studyNotes } from '@/app/actions/study-notes';
import { formats, citation, noteText } from '@/lib/study-notes/note.mjs';

const field = 'block w-full mt-1 rounded-lg border border-white/15 bg-[#101116] p-2 text-sm';
const button = 'rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-50';
const primary = button + ' bg-[#a64d40] hover:bg-[#943f34]';
const empty = { title: '', format: 'concise', documentIds: [] };

export default function StudyNotes({ initialId = null }) {
  const [expanded, expand] = useState(!!initialId);
  const [library, setLibrary] = useState(null);
  const [config, setConfig] = useState(empty);
  const [note, setNote] = useState(null);
  const [draft, setDraft] = useState(null);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const request = useRef(null);
  const retry = useRef(null);
  const busy = useRef(false);

  useEffect(() => {
    if (initialId) run('Checking sources…', () => open(initialId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialId]);

  function change(values) {
    request.current = null;
    setError('');
    setConfig({ ...config, ...values });
  }

  function run(label, task) {
    if (busy.current) return;
    busy.current = true;
    setMessage('');
    setError('');
    setPending(label);
    retry.current = () => run(label, task);
    Promise.resolve().then(task).catch(err => {
      if (err?.status === 'unavailable') {
        setNote(null);
        setDraft(null);
        setLibrary(null);
        retry.current = refresh;
      }
      setError(err?.error || 'Operation failed. Try again or check your browser permissions.');
    }).finally(() => { busy.current = false; setPending(''); });
  }

  async function call(action, input) {
    const result = await studyNotes(action, input);
    if (result.error) throw result;
    return result;
  }
  const refresh = () => run('Loading study notes…', async () => setLibrary(await call('library')));
  async function open(id) {
    setNote((await call('open', { id })).note);
    setDraft(null);
  }
  function generate() {
    request.current ||= crypto.randomUUID();
    run('Selecting passages and checking citations…', async () => {
      const result = await generateStudyNote(config, request.current);
      if (result.error) throw result;
      await open(result.noteId);
      setConfig(empty);
      request.current = null;
    });
  }
  function remove(entry) {
    if (!window.confirm('Permanently delete this study note?')) return;
    run('Deleting…', async () => {
      await call('delete', { id: entry.id, revision: entry.revision });
      setNote(null);
      setLibrary(await call('library'));
    });
  }
  function output(copy) {
    run('Checking sources…', async () => {
      const current = (await call('open', { id: note.id })).note;
      setNote(current);
      const text = noteText(current);
      if (copy) {
        await navigator.clipboard.writeText(text);
        setMessage('Copied with citations.');
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        link.download = 'study-note.txt';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
    });
  }

  return <section aria-label="Private study notes" className="rounded-xl border border-white/10 bg-[#191a20]">
    <button className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={expanded} disabled={!!pending}
      onClick={() => { if (!expanded) {
          if (draft) run('Checking sources…', async () => { await call('open', { id: draft.id }); });
          else { setNote(null); setLibrary(null); refresh(); }
        }
        expand(!expanded); }}>
      <BookOpenText size={20} className="text-[#e69886]" />
      <span className="flex-1 font-semibold">AI study notes</span>
      <span className="text-xs text-white/60">Private</span><ChevronDown size={16} className={expanded ? 'rotate-180' : ''} />
    </button>
    {expanded && <div className="space-y-4 border-t border-white/10 p-4">
      {pending && <p role="status">{pending}</p>}
      {message && <p role="status">{message}</p>}
      {error && <div role="alert" className="text-sm text-orange-200">{error} <button className={button}
        onClick={() => retry.current?.()}>Retry</button></div>}
      <fieldset disabled={!!pending} className="min-w-0">
        {note && pending !== 'Checking sources…' ? <article className="space-y-4">
          {draft ? <>
            <label className="block">Note title<input className={field} maxLength={100} value={draft.title}
              onChange={e => { setError(''); setDraft({ ...draft, title: e.target.value }); }} /></label>
            <label className="block">Personal edits<textarea className={field} rows={10} maxLength={24000}
              value={draft.body} onChange={e => { setError(''); setDraft({ ...draft, body: e.target.value }); }} /></label>
            <p className="text-xs text-white/60">Your changes are saved separately from the verified excerpts below.</p>
            <button className={primary} disabled={!draft.title.trim()} onClick={() => run('Saving…', async () => {
              setNote((await call('save', draft)).note);
              setDraft(null);
            })}>Save changes</button>{' '}
            <button className={button} onClick={() => { setDraft(null); setError(''); }}>Cancel</button>
          </> : <>
            <button className={button} onClick={() => { setNote(null); setLibrary(null); refresh(); }}>All study notes</button>
            <h2 className="break-words text-xl font-semibold">{note.title}</h2>
            <div className="flex flex-wrap gap-2">
              <button className={button} onClick={() => setDraft({ id: note.id, revision: note.revision, title: note.title,
                body: note.body ?? note.blocks.map(b => b.heading + '\n' + b.excerpt).join('\n\n') })}>Edit or rename</button>
              <button className={button} onClick={() => output(true)}>Copy</button>
              <button className={button} onClick={() => output(false)}>Export .txt</button>
              <button className={button} onClick={() => remove(note)}>Delete study note</button>
            </div>
            {note.body != null && <div><h3 className="text-sm text-orange-200">Personal edits</h3>
              <p className="whitespace-pre-wrap break-words">{note.body}</p></div>}
          </>}
          <h3 className="text-sm text-white/70">Verified excerpts · {note.format}</h3>
          {note.blocks.map((b, i) => <div key={i} className="space-y-1 border-l-2 border-[#b36357] pl-4">
            <span className="text-xs text-[#e69886]">{b.kind}</span>
            <h4 className="break-words font-semibold">{b.heading}</h4>
            <blockquote className="whitespace-pre-wrap break-words text-sm leading-6">{b.excerpt}</blockquote>
            <p className="break-words text-xs text-white/60">{citation(b)}</p>
          </div>)}
        </article> : !note && library && <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <h2 className="font-semibold">Create from indexed documents</h2>
            <p className="text-sm text-white/65">Choose up to three personal documents. Study notes stay private.</p>
            {library.documents.length ? <>
              <div className="max-h-40 space-y-2 overflow-auto">
                {library.documents.map(d => <label key={d.id} className="flex items-center gap-2 break-all text-sm">
                  <input type="checkbox" checked={config.documentIds.includes(d.id)}
                    disabled={config.documentIds.length >= 3 && !config.documentIds.includes(d.id)}
                    onChange={e => change({ documentIds: e.target.checked ? [...config.documentIds, d.id] :
                      config.documentIds.filter(id => id !== d.id) })} />{d.title}</label>)}
              </div>
              <label className="block text-sm">Study note title<input className={field} maxLength={100}
                value={config.title} onChange={e => change({ title: e.target.value })} /></label>
              <label className="block text-sm">Note format<select className={field} value={config.format}
                onChange={e => change({ format: e.target.value })}>{formats.map(f => <option key={f}>{f}</option>)}</select></label>
              <button className={primary} disabled={!config.title.trim() || !config.documentIds.length}
                onClick={generate}>Generate study note</button>
            </> : <p>No indexed documents yet. Upload a personal document and wait for indexing.</p>}
          </div>
          <div className="space-y-3">
            <h2 className="font-semibold">Saved study notes</h2>
            {!library.notes.length && <p className="text-sm text-white/60">Your first study note will appear here.</p>}
            {library.notes.map(n => n.unavailable ? <div key={n.id}>Source unavailable{' '}
              <button className={button} onClick={() => remove(n)}>Delete study note</button></div> :
              <button key={n.id} className={button + ' block w-full break-words text-left'}
                onClick={() => run('Checking sources…', () => open(n.id))}>{n.title} · {n.format}</button>)}
          </div>
        </div>}
      </fieldset>
    </div>}
  </section>;
}
