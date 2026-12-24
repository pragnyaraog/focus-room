'use client';

import { useEffect, useRef, useState } from 'react';
import { BookOpenCheck, ChevronDown } from 'lucide-react';
import { sessionSummaries } from '@/app/actions/session-summaries';
import { draw } from './Board';

const button = 'rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-50';
const groups = {
  topic: 'Session topics', concept: 'Important concepts', discussion: 'Discussion highlights',
  resolved: 'Marked resolved in chat', open: 'Marked open in chat',
  questions: 'Questions · resolution unconfirmed', review: 'Revision material',
};
const date = value => new Date(value).toLocaleString();

function BoardSnapshot({ board }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    const context = ref.current.getContext('2d');
    context.clearRect(0, 0, 1000, 560);
    for (const stroke of board.strokes) draw(context, stroke);
  }, [board]);
  if (!board) return <p>No verified whiteboard snapshot for this session.</p>;
  return <div>
    <p>Room board at capture · revision {board.revision} · {board.pen} pen strokes · {board.eraser} eraser strokes</p>
    {board.strokes?.length > 0 && <canvas ref={ref} width="1000" height="560" aria-label="Whiteboard at capture"
      className="mt-2 w-full max-w-xl rounded-lg bg-[#101218]" />}
    <p className="text-xs text-slate-400">Counts describe the whole board. Preview available only while that revision remains current.</p>
  </div>;
}

function Recap({ value }) {
  return <article className="space-y-4 border-t border-white/10 pt-4 text-sm">
    <header className="space-y-1">
      <h3 className="break-words text-base font-semibold">{value.name}</h3>
      {(value.subject || value.topic) && <p>{[value.subject, value.topic].filter(Boolean).join(' · ')}</p>}
      <p>{date(value.started)} – {date(value.until)}</p>
      <p className="text-orange-200">{value.live ? 'Elapsed at capture' : 'Recorded duration'} · {Math.floor(value.seconds / 60)}m {value.seconds % 60}s</p>
      <p>{value.count} text messages included{value.partial ? ' · Recent messages only' : ''}</p>
    </header>
    {!value.count && <p>No eligible chat in this window. Only recorded session information is shown.</p>}
    {Object.entries(groups).map(([kind, title]) => value.groups[kind].length > 0 && <section key={kind}>
      <h4 className="mb-2 font-semibold">{title}</h4>
      {value.groups[kind].map(m => <blockquote key={m.id} className="mb-2 border-l-2 border-[#b36357] pl-3">
        <p className="whitespace-pre-wrap break-words">{m.excerpt ?? m.text}</p>
        {m.excerpt && <details className="mt-1 text-xs text-slate-300">
          <summary className="cursor-pointer">Full message</summary>
          <p className="whitespace-pre-wrap break-words">{m.text}</p>
        </details>}
        <small className="text-slate-400">Room chat · {date(m.at)} · {m.id.slice(0, 8)}</small>
      </blockquote>)}
    </section>)}
    {value.tasks.length > 0 && <section>
      <h4 className="font-semibold">Suggested revision tasks</h4>
      <ul className="list-disc space-y-1 pl-4">{value.tasks.map(task =>
        <li className="break-words" key={task.id}>{task.instruction} · Chat {task.id.slice(0, 8)}
          <span className="block text-xs text-slate-300">“{(task.excerpt ?? task.text).slice(0, 150)}{(task.excerpt ?? task.text).length > 150 ? '…' : ''}”</span></li>)}</ul>
    </section>}
    <BoardSnapshot board={value.board} />
  </article>;
}

export default function SessionSummaries({ room = null, initialSession = null }) {
  const [expanded, expand] = useState(!!initialSession);
  const [sessions, setSessions] = useState([]);
  const [selected, select] = useState(initialSession || '');
  const [summary, show] = useState(null);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const gate = useRef(false);
  const retry = useRef('list');
  const active = sessions.find(item => item.id === selected);

  useEffect(() => {
    if (initialSession) void run('open');
    // Each dashboard deep link mounts a new keyed instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSession]);

  async function run(action) {
    if (gate.current) return;
    gate.current = true;
    retry.current = action;
    setPending(action);
    setError('');
    show(null);
    try {
      const data = await sessionSummaries(action, room, action === 'list' ? null : selected);
      if (data.error) {
        if (data.unavailable) {
          setSessions([]);
          select('');
          retry.current = 'list';
        }
        setError(data.error);
      } else if (action === 'list') {
        setSessions(data.sessions);
        select(data.sessions[0]?.id || '');
      } else {
        show(data.summary);
        setSessions(old => old.map(s => s.id === selected ? { ...s, saved: true } : s));
      }
    } catch { setError('Could not load your session. Try again.'); }
    finally { gate.current = false; setPending(''); }
  }

  return <section id="session-summaries" aria-label="Session summaries" className="min-w-0 rounded-xl border border-white/10 bg-[#191b23] p-4 text-white">
    <button className="flex w-full items-center gap-2 text-left font-semibold" aria-expanded={expanded}
      disabled={!!pending} onClick={() => {
        if (!expanded) { setSessions([]); void run('list'); }
        else show(null);
        expand(!expanded);
      }}>
      <BookOpenCheck size={18} className="text-[#e69886]" />Session summaries
      <ChevronDown size={16} className={'ml-auto ' + (expanded ? 'rotate-180' : '')} />
    </button>
    {expanded && <div className="mt-4 space-y-3">
      <p className="text-xs leading-5 text-slate-300">Private to you while you retain room access. Generation sends up to 40 recent text messages from your session to Gemini. No audio or video is used.</p>
      {pending && <p role="status">{pending === 'generate' ? 'Checking sources and saving…' : 'Loading sessions…'}</p>}
      {error && <p role="alert" className="text-sm text-orange-200">{error}{' '}
        <button className={button} onClick={() => run(retry.current)}>Retry</button></p>}
      {!sessions.length && !summary && !pending && !error && <p className="text-sm">No eligible room sessions yet.</p>}
      <div className="flex flex-wrap gap-2">
        {sessions.length > 0 && <select aria-label="Study session" className="w-full min-w-0 rounded-lg bg-black/40 p-2 text-sm"
          disabled={!!pending} value={selected} onChange={e => { select(e.target.value); show(null); setError(''); }}>
          {sessions.map(s => <option key={s.id} value={s.id}>{s.name} · {date(s.started)}{s.live ? ' · No end recorded' : ''}{s.saved ? ' · Saved' : ''}</option>)}
        </select>}
        {active?.saved && <button className={button} disabled={!!pending} onClick={() => run('open')}>View saved summary</button>}
        {active && <button className={button + ' bg-[#a64d40]'} disabled={!!pending}
          onClick={() => run('generate')}>{active.saved ? 'Update saved summary' : 'Generate and save'}</button>}
        <button className={button} disabled={!!pending} onClick={() => run('list')}>Refresh sessions</button>
      </div>
      {summary && <Recap value={summary} />}
    </div>}
  </section>;
}
