'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { flashcardWorkspace, generateFlashcards } from '@/app/actions/flashcards';
import { deckCounts, ratings } from '@/lib/flashcards/deck.mjs';

const button = 'rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10 focus-visible:outline focus-visible:outline-[#e48e7d] disabled:opacity-50';
const field = 'rounded-lg border border-white/15 bg-[#0D0F12] p-2';
const panel = 'space-y-4 rounded-xl border border-white/10 bg-[#161923] p-4 md:p-6';
const ratingLabel = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };
const date = (value, time = false) => value
  ? (time ? new Date(value).toLocaleString() : new Date(value).toLocaleDateString()) : 'None scheduled';

function RatingCounts({ counts }) {
  return <p className="text-sm">{ratings.map((rating) => `${ratingLabel[rating]} ${counts[rating]}`).join(' · ')}</p>;
}

export default function FlashcardWorkspace({ initialDecks, documents, initialError, initialView = null }) {
  const [library, setLibrary] = useState(initialDecks);
  const [config, setConfig] = useState({ title: '', topic: '', count: 10, difficulty: 'medium', style: 'mixed', documentIds: [] });
  const [showForm, setShowForm] = useState(!initialView && initialDecks.length === 0);
  const [view, setView] = useState(initialView);
  const [stack, setStack] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [source, setSource] = useState(null);
  const [pending, setPending] = useState('');
  const [error, setError] = useState(initialError || '');
  const [stale, setStale] = useState(false);
  const [retry, setRetry] = useState(null);
  const gate = useRef(false);
  const draftKey = useRef(null);
  const card = stack?.cards[stack.queue_position];
  const active = Boolean(card);

  function edit(changes) {
    draftKey.current = null;
    setConfig((current) => ({ ...current, ...changes }));
  }

  async function run(label, work) {
    if (gate.current) return;
    gate.current = true;
    setPending(label);
    setError('');
    try { await work(); }
    catch { setError('Could not confirm the operation. Try again.'); }
    finally { gate.current = false; setPending(''); }
  }

  async function refreshLibrary() {
    const result = await flashcardWorkspace('library');
    if (result.status === 'ok') setLibrary(result.decks);
  }

  function accept(result, deckId) {
    if (result.status === 'ok') return true;
    if (result.status === 'unavailable') {
      setView(null);
      setStack(null);
      setSource(null);
      setRevealed(false);
      setRetry(null);
      setLibrary((current) => current.map((deck) => deck.id === deckId ? { id: deckId, unavailable: true } : deck));
    }
    setError(result.error);
    return false;
  }

  async function open(action, deckId) {
    const result = await flashcardWorkspace(action, { deckId });
    if (!accept(result, deckId)) return false;
    setView(result);
    setStack(action === 'open' ? null : {
      mode: action, cards: result.cards, queue_position: 0, session: crypto.randomUUID(), summary: null,
    });
    setShowForm(false);
    setRevealed(false);
    setSource(null);
    setRetry(null);
    setStale(false);
    return true;
  }

  function generate(event) {
    event.preventDefault();
    void run('Generating flashcard deck…', async () => {
      draftKey.current ??= crypto.randomUUID();
      const result = await generateFlashcards(config, draftKey.current);
      if (!result.deckId) { setError(result.error); return; }
      if (await open('open', result.deckId)) draftKey.current = null;
      await refreshLibrary();
    });
  }

  function rate(rating) {
    if (!revealed || !card || stale || stack.mode !== 'queue') return;
    void run('Saving review…', async () => {
      const event = retry ?? { rating, event: crypto.randomUUID() };
      setRetry(event);
      const result = await flashcardWorkspace('rate', {
        deckId: view.deck.id, card: card.id, revision: card.revision, session: stack.session, ...event,
      });
      if (!accept(result, view.deck.id)) {
        if (['stale', 'conflict'].includes(result.status)) {
          setStale(true);
          setRetry(null);
        }
        return;
      }
      setView({ ...view, progress: result.progress });
      setStack({ ...stack, queue_position: stack.queue_position + 1, summary: result.ratings });
      setRetry(null);
      setRevealed(false);
      setSource(null);
      await refreshLibrary();
    });
  }

  return <main className="mx-auto max-w-5xl space-y-4 p-4 text-slate-100 md:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">AI Flashcards</h1>
      {!showForm && <button type="button" className={button} disabled={!!pending || active}
        onClick={() => { setShowForm(true); setStack(null); setView(null); }}>Generate deck</button>}
    </header>
    {pending && <p role="status" className="text-sm text-slate-300">{pending}</p>}
    {error && <p role="alert" className="rounded-lg bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}

    {showForm && <form className={panel} onSubmit={generate}>
      <h2 className="text-lg font-semibold">Generate a document deck</h2>
      <fieldset disabled={!!pending} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Deck title<input className={field} required maxLength={100}
            value={config.title} onChange={(event) => edit({ title: event.target.value })} /></label>
          <label className="grid gap-1 text-sm">Topic (optional)<input className={field} maxLength={100}
            value={config.topic} onChange={(event) => edit({ topic: event.target.value })} /></label>
          <label className="grid gap-1 text-sm">Number of cards<select className={field} value={config.count}
            onChange={(event) => edit({ count: Number(event.target.value) })}>
            {deckCounts.map((count) => <option key={count}>{count}</option>)}
          </select></label>
          <label className="grid gap-1 text-sm">Difficulty<select className={field} value={config.difficulty}
            onChange={(event) => edit({ difficulty: event.target.value })}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select></label>
          <label className="grid gap-1 text-sm">Card style<select className={field} value={config.style}
            onChange={(event) => edit({ style: event.target.value })}>
            <option value="definition">Definitions</option><option value="conceptual">Conceptual</option><option value="mixed">Mixed</option>
          </select></label>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Study documents (up to three)</legend>
          {documents.length === 0 && <p className="text-sm text-slate-300">Index a personal document in <Link className="underline" href="/doubt-solver">Doubt Solver</Link> to start.</p>}
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {documents.map(({ id, title }) => {
              const checked = config.documentIds.includes(id);
              return <label key={id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 accent-[#B36357]" checked={checked}
                  disabled={!checked && config.documentIds.length >= 3}
                  onChange={() => edit({ documentIds: checked ? config.documentIds.filter((key) => key !== id) : [...config.documentIds, id] })} />
                <span className="break-all">{title}</span>
              </label>;
            })}
          </div>
        </fieldset>
        <button className={button} type="submit" disabled={config.documentIds.length === 0}>Generate deck</button>
      </fieldset>
    </form>}

    {view && <section className={panel} aria-label="Open deck">
      <h2 className="break-words text-xl font-semibold">{view.deck.title}</h2>
      {!active && <>
        <p className="text-sm">{view.progress.reviewed} cards reviewed · {view.progress.newCount} new · {view.progress.due} due · {view.progress.later} scheduled</p>
        <p className="text-sm">Next scheduled review · {date(view.progress.nextReview, true)}</p>
        {!stack && <><p className="text-sm">Lifetime reviews · {view.ratings.total}</p><RatingCounts counts={view.ratings} /></>}
        {stack?.summary && <div role="status" className="space-y-1">
          <h3 className="font-semibold">Review summary</h3>
          <p>{stack.summary.total} cards reviewed · {view.progress.due} still due · {view.progress.newCount} new</p>
          <RatingCounts counts={stack.summary} />
        </div>}
        {stack?.mode === 'queue' && !stack.cards.length && <p role="status">No cards are currently due.</p>}
        {stack?.mode === 'practice' && <p role="status">Practice finished. Your schedule was not changed.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={!!pending}
            onClick={() => void run('Checking due cards…', () => open('queue', view.deck.id))}>Start review</button>
          <button type="button" className={button} disabled={!!pending}
            onClick={() => void run('Opening practice…', () => open('practice', view.deck.id))}>Practice all cards</button>
        </div>
      </>}
      {card && <>
        <p role="status" className="text-sm text-slate-300">
          {stack.mode === 'practice' ? 'Practice · No scheduling changes · ' : ''}Card {stack.queue_position + 1} of {stack.cards.length}
        </p>
        <h3 className="whitespace-pre-wrap break-words text-lg font-medium">{card.front}</h3>
        {!revealed && <button type="button" className={button} onClick={() => setRevealed(true)}>Reveal answer</button>}
        {revealed && <>
          <p className="whitespace-pre-wrap break-words rounded-lg bg-black/30 p-3">{card.back}</p>
          <button type="button" className={button} disabled={!!pending} onClick={() => void run('Checking source access…', async () => {
            const result = await flashcardWorkspace('source', { deckId: view.deck.id, card: card.id });
            if (accept(result, view.deck.id)) setSource(result.source);
          })}>Show source</button>
          {source && <div className="space-y-1 break-words text-sm">
            <p>{source.title} · {source.page === null ? `Text passage ${source.chunkIndex + 1}` : `Page ${source.page}`}</p>
            <blockquote className="whitespace-pre-wrap text-slate-300">{source.excerpt}</blockquote>
          </div>}
          {stack.mode === 'practice'
            ? <button type="button" className={button} disabled={!!pending} onClick={() => {
              setStack({ ...stack, queue_position: stack.queue_position + 1 }); setRevealed(false); setSource(null);
            }}>Next card</button>
            : <div className="flex flex-wrap gap-2" aria-label="Rate your recall">
              {ratings.map((rating) => <button key={rating} type="button" className={button}
                disabled={!!pending || stale || Boolean(retry && retry.rating !== rating)}
                onClick={() => rate(rating)}>{retry?.rating === rating ? `Retry ${ratingLabel[rating]}` : ratingLabel[rating]}</button>)}
            </div>}
        </>}
        {stale && <button type="button" className={button} disabled={!!pending}
          onClick={() => void run('Refreshing due cards…', () => open('queue', view.deck.id))}>Refresh due queue</button>}
        <button type="button" className={button} disabled={!!pending}
          onClick={() => void run('Opening deck…', () => open('open', view.deck.id))}>Exit session</button>
      </>}
    </section>}

    {!active && <section className={panel} aria-label="Deck library">
      <h2 className="text-lg font-semibold">Deck library</h2>
      {!library.length && <p className="text-sm text-slate-300">No saved decks yet.</p>}
      <ul className="space-y-3">
        {library.map((deck) => <li key={deck.id} className="flex flex-wrap justify-between gap-3 border-t border-white/10 pt-3">
          {deck.unavailable ? <p className="text-sm">Source no longer available</p> : <>
            <div>
              <h3 className="break-words font-medium">{deck.title}</h3>
              <p className="text-sm text-slate-300">{deck.count} cards · {deck.newCount} new · {deck.due} due · {deck.later} later</p>
              <p className="text-sm text-slate-300">Created {date(deck.createdAt)} · Last review {deck.lastReview ? date(deck.lastReview) : 'None yet'}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} disabled={!!pending}
                onClick={() => void run('Opening deck…', () => open('open', deck.id))}>Open deck</button>
              <button type="button" className={button} disabled={!!pending}
                onClick={() => void run('Checking due cards…', () => open('queue', deck.id))}>Start review</button>
            </div>
          </>}
        </li>)}
      </ul>
    </section>}
  </main>;
}
