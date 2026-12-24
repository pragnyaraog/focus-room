'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, RefreshCw } from 'lucide-react';
import { revisionPlan } from '@/app/actions/revision';

export default function RevisionPlan() {
  const [plan, setPlan] = useState(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const load = useCallback(async (change = null) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError('');
    try {
      const result = await revisionPlan(change);
      setPlan(result.plan ?? null);
      setError(result.error ?? '');
    } catch {
      setPlan(null);
      setError('Could not load your revision plan. Refresh to try again.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, []);
  useEffect(() => {
    void load();
    const refresh = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [load]);
  useEffect(() => {
    if (!plan) return;
    const delay = Date.parse(plan.day + 'T00:00:00Z') + 86400000 - Date.now();
    const timer = setTimeout(() => void load(), Math.max(60000, delay + 500));
    return () => clearTimeout(timer);
  }, [plan, load]);

  return <section aria-label="Daily revision" aria-busy={pending}
    className="rounded-2xl border border-[#33343b] bg-[#1D1D22] p-5 sm:p-6">
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-lg font-semibold">Today’s revision</h2>
      <button type="button" disabled={pending} onClick={() => load()} aria-label="Refresh revision plan"
        className="rounded-md p-2 text-slate-300 hover:bg-white/10 disabled:opacity-50">
        <RefreshCw size={16} className={pending ? 'animate-spin' : ''} />
      </button>
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-orange-200">{error}</p>}
    {pending && !plan && <p role="status" className="text-sm text-slate-300">Checking your study records…</p>}
    {plan && <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0">
        <div role="status" className="flex flex-wrap justify-between gap-2 text-xs text-slate-300">
          <span>{plan.completed} of {plan.tasks.length} complete · {plan.minutes} min planned</span>
          <span>{plan.day} UTC</span>
        </div>
        <progress className="my-3 h-1.5 w-full accent-[#de8f7e]" aria-label="Revision progress"
          value={plan.completed} max={plan.tasks.length} />
        <ol className="divide-y divide-white/10">{plan.tasks.map(task => <li key={task.key}
          className="flex items-start gap-3 py-3">
          <button role="checkbox" aria-checked={task.done} aria-label={task.title} disabled={pending}
            onClick={() => load({ key: task.key, day: plan.day, done: !task.done })}
            className={'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border disabled:opacity-60 ' +
              (task.done ? 'border-emerald-400 bg-emerald-400 text-black' : 'border-slate-500 hover:border-white')}>
            {task.done && <Check size={15} />}
          </button>
          <div className="min-w-0 flex-1">
            <Link href={task.href} prefetch={false} className="break-words text-sm font-medium hover:underline">
              {task.title} <ArrowUpRight className="inline text-[#e69886]" size={14} />
            </Link>
            <p className="mt-1 break-words text-xs leading-5 text-slate-300">{task.reason}</p>
          </div>
          <span className="mt-1 text-xs text-slate-300">{task.minutes} min</span>
        </li>)}</ol>
        <p className="text-xs text-slate-400">Check off your work here. Scores and card schedules change only in their own workspaces.</p>
      </div>
      <aside className="space-y-3 rounded-xl bg-black/20 p-4 text-sm">
        <h3 className="font-semibold">{plan.cold ? 'Start with recall' : 'Where to focus'}</h3>
        {plan.cold ? <p>No scored quiz or reviewed cards available yet. Start small and check what you remember.</p> :
          plan.topics.length ? <>
            <p className="text-xs text-slate-300">Below 70% on answered questions, grouped by source across the latest completed attempts.</p>
            {plan.topics.map((t, i) => <p key={i} className="break-words">{t.title}
              <span className="block text-xs text-orange-200">{t.correct} of {t.answered} answered correctly</span></p>)}
          </> : <p className="text-slate-300">No source with at least two answered questions is below 70%.</p>}
        {plan.difficultDeck && <p className="break-words text-xs text-slate-300">
          {plan.difficultDeck.title} · You last rated {plan.difficultDeck.count} of {plan.difficultDeck.reviewed} reviewed cards Again or Hard.
        </p>}
        {plan.due > 0 && <Link href="/flashcards" className="block text-orange-200 hover:underline">{plan.due} cards due now ↗</Link>}
        <p className="border-t border-white/10 pt-3 text-xs leading-5 text-slate-300">
          {plan.sessions >= 3 ? 'Based on ' + plan.sessions + ' recorded sessions over ' + plan.days + ' active days in the last week.' :
            'Using a starter time budget until three qualifying sessions are available in the last seven days.'} Up to {plan.target} min today.
        </p>
      </aside>
    </div>}
  </section>;
}
