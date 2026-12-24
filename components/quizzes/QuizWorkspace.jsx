'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { generateQuiz, quizWorkspace } from '@/app/actions/quizzes';

const actionClass = 'rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10 focus-visible:outline focus-visible:outline-[#e48e7d] disabled:opacity-50';
const fieldClass = 'rounded-lg border border-white/15 bg-[#0D0F12] p-2 text-slate-100';
const cardClass = 'space-y-4 rounded-xl border border-white/10 bg-[#161923] p-4 md:p-6';
const labels = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const options = ['A', 'B', 'C', 'D'];
const optionText = (choices, id) => choices[options.indexOf(id)] ?? 'Unanswered';

export default function QuizWorkspace({ initialLibrary, documents, initialError, initialView = null }) {
  const [library, setLibrary] = useState(initialLibrary);
  const [config, setConfig] = useState({ title: '', topic: '', documentIds: [], difficulty: 'medium', count: 5, format: 'mcq' });
  const [showForm, setShowForm] = useState(!initialView && initialLibrary.length === 0);
  const [view, setView] = useState(initialView);
  const [answers, setAnswers] = useState({});
  const [position, setPosition] = useState(0);
  const [pending, setPending] = useState('');
  const [error, setError] = useState(initialError || '');
  const locked = useRef(false);
  const generationKey = useRef(null);
  const attemptKey = useRef(null);

  function edit(changes) {
    generationKey.current = null;
    setConfig((current) => ({ ...current, ...changes }));
  }

  async function run(label, operation) {
    if (locked.current) return;
    locked.current = true;
    setPending(label);
    setError('');
    try { await operation(); }
    catch { setError('Could not complete the quiz operation. Try again.'); }
    finally {
      locked.current = false;
      setPending('');
    }
  }

  async function refreshLibrary() {
    const result = await quizWorkspace('library');
    if (result.status === 'ok') setLibrary(result.quizzes);
  }

  async function move(operation, quizId, attemptId = null, selections = null) {
    const result = await quizWorkspace(operation, quizId, attemptId, selections);
    if (result.status !== 'ok') {
      if (result.status === 'unavailable') {
        setView(null);
        setLibrary((current) => current.map((item) => item.id === quizId ? { id: quizId, unavailable: true } : item));
      }
      setError(result.error);
      return false;
    }
    setView(result);
    setShowForm(false);
    if (operation !== 'submit') {
      setAnswers({});
      setPosition(0);
    }
    return true;
  }

  function start(quizId) {
    if (!attemptKey.current || attemptKey.current.quizId !== quizId) {
      attemptKey.current = { quizId, id: crypto.randomUUID() };
    }
    return run('Starting attempt…', async () => {
      if (await move('start', quizId, attemptKey.current.id)) {
        attemptKey.current = null;
        await refreshLibrary();
      }
    });
  }

  function onGenerate(event) {
    event.preventDefault();
    return run('Generating quiz…', async () => {
      generationKey.current ??= crypto.randomUUID();
      const result = await generateQuiz(config, generationKey.current);
      if (!result.quizId) {
        setError(result.error);
        return;
      }
      if (await move('open', result.quizId)) generationKey.current = null;
      await refreshLibrary();
    });
  }

  const question = view?.questions?.[position];
  const answered = Object.keys(answers).length;

  return <main className="mx-auto max-w-5xl space-y-4 p-4 text-slate-100 md:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">AI Quizzes</h1>
      {!showForm && <button type="button" className={actionClass} disabled={!!pending || !!question}
        onClick={() => { setView(null); setShowForm(true); }}>Generate Quiz</button>}
    </header>
    {pending && <p role="status" className="text-sm text-slate-300">{pending}</p>}
    {error && <p role="alert" className="rounded-lg bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}

    {showForm && <form onSubmit={onGenerate} className={cardClass}>
      <h2 className="text-lg font-semibold">Generate a document quiz</h2>
      <fieldset disabled={!!pending} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Quiz title
            <input required maxLength={100} className={fieldClass} value={config.title} onChange={(event) => edit({ title: event.target.value })} />
          </label>
          <label className="grid gap-1 text-sm">Topic (optional)
            <input maxLength={100} className={fieldClass} value={config.topic} onChange={(event) => edit({ topic: event.target.value })} />
          </label>
          <label className="grid gap-1 text-sm">Difficulty
            <select className={fieldClass} value={config.difficulty} onChange={(event) => edit({ difficulty: event.target.value })}>
              {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Number of questions
            <select className={fieldClass} value={config.count} onChange={(event) => edit({ count: Number(event.target.value) })}>
              {[5, 10, 15].map((count) => <option key={count}>{count}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Question format
            <select className={fieldClass} value={config.format} onChange={(event) => edit({ format: event.target.value })}>
              <option value="mcq">Multiple choice</option>
              <option value="true_false">True/False</option>
              <option value="mixed">Mixed</option>
            </select>
          </label>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Study documents (up to three)</legend>
          {documents.length === 0 && <p className="text-sm text-slate-300">Index a personal document in <Link className="underline" href="/doubt-solver">Doubt Solver</Link> to start.</p>}
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {documents.map((document) => {
              const selected = config.documentIds.includes(document.id);
              return <label key={document.id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 accent-[#B36357]" checked={selected}
                  disabled={!selected && config.documentIds.length >= 3}
                  onChange={() => edit({ documentIds: selected ? config.documentIds.filter((id) => id !== document.id)
                    : [...config.documentIds, document.id] })} />
                <span className="break-all">{document.title}</span>
              </label>;
            })}
          </div>
        </fieldset>
        <button type="submit" className={actionClass} disabled={config.documentIds.length === 0}>Generate Quiz</button>
      </fieldset>
    </form>}

    {view && <section className={cardClass} aria-label={view.results ? 'Quiz results' : 'Quiz'}>
      <h2 className="text-xl font-semibold">{view.quiz.title}</h2>
      {!question && !view.results && <>
        <p className="text-sm text-slate-300">{labels[view.quiz.difficulty]} · {view.quiz.count} questions</p>
        <button type="button" className={actionClass} disabled={!!pending} onClick={() => void start(view.quiz.id)}>Start attempt</button>
        {view.attempts?.length > 0 && <ul className="space-y-2">
          {view.attempts.map((attempt) => <li key={attempt.id} className="flex flex-wrap items-center gap-2 text-sm">
            <button type="button" className={actionClass} disabled={!!pending} onClick={() =>
              void run('Opening attempt…', () => move(attempt.completedAt ? 'review' : 'resume', view.quiz.id, attempt.id))}>
              {attempt.completedAt ? `Review ${attempt.score}% attempt` : 'Resume attempt'}
            </button>
            <span>{new Date(attempt.startedAt).toLocaleDateString()}</span>
          </li>)}
        </ul>}
      </>}
      {question && <>
        <p role="status" className="text-sm text-slate-300">
          Question {position + 1} of {view.questions.length} · {answered} answered
        </p>
        <fieldset key={question.id} disabled={!!pending} className="space-y-2">
          <legend className="mb-2 font-medium">{question.text}</legend>
          {question.options.map((option, index) => <label key={index} className="flex gap-2 rounded-lg border border-white/10 p-3 text-sm">
            <input type="radio" name={`quiz-question-${question.id}`} className="accent-[#B36357]"
              checked={answers[question.id] === options[index]} onChange={() =>
                setAnswers((current) => ({ ...current, [question.id]: options[index] }))} />
            <span>{option}</span>
          </label>)}
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button className={actionClass} type="button" disabled={!!pending} onClick={() => {
            if (answered && !window.confirm('Leave this attempt? Unsubmitted choices will be cleared.')) return;
            void run('Opening quiz…', () => move('open', view.quiz.id));
          }}>Exit attempt</button>
          <button className={actionClass} type="button" disabled={position === 0 || !!pending}
            onClick={() => setPosition(position - 1)}>Previous question</button>
          <button className={actionClass} type="button" disabled={position === view.questions.length - 1 || !!pending}
            onClick={() => setPosition(position + 1)}>Next question</button>
          <button className={actionClass} type="button" disabled={!!pending} onClick={() => {
            if (locked.current || !window.confirm(`Submit this attempt? ${view.questions.length - answered} unanswered.`)) return;
            void run('Scoring attempt…', async () => {
              if (await move('submit', view.quiz.id, view.attemptId,
                Object.entries(answers).map(([id, optionId]) => ({ questionId: Number(id), optionId })))) await refreshLibrary();
            });
          }}>Submit attempt</button>
        </div>
      </>}
      {view.results && <>
        <p className="text-xl font-semibold">Score {view.percentage}%</p>
        <p className="text-sm">{view.quiz.count} questions · {view.correct} correct · {view.incorrect} incorrect · {view.unanswered} unanswered</p>
        <ol className="space-y-3">
          {view.results.map((item) => <li key={item.id} className="space-y-1 rounded-lg border border-white/10 p-3 text-sm">
            <h3 className="font-medium">{item.id}. {item.text}</h3>
            <p>{!item.selected ? 'Unanswered' : item.selected === item.correctOption ? 'Correct' : 'Incorrect'}</p>
            <p>Your answer · {optionText(item.options, item.selected)}</p>
            <p>Correct answer · {optionText(item.options, item.correctOption)}</p>
            <p>{item.explanation}</p>
            <details>
              <summary className="cursor-pointer">Source · {item.source.title} · {item.source.page === null
                ? `Text passage ${item.source.chunkIndex + 1}` : `Page ${item.source.page}`}</summary>
              <blockquote className="mt-1 whitespace-pre-wrap text-slate-300">{item.source.excerpt}</blockquote>
            </details>
          </li>)}
        </ol>
        <button className={actionClass} type="button" disabled={!!pending} onClick={() => void start(view.quiz.id)}>Retake quiz</button>
      </>}
    </section>}

    {!question && <section className={cardClass} aria-label="Quiz library">
      <h2 className="text-lg font-semibold">Quiz library</h2>
      {library.length === 0 && <p className="text-sm text-slate-300">No saved quizzes yet.</p>}
      <ul className="space-y-3">
        {library.map((quiz) => <li key={quiz.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          {quiz.unavailable ? <p className="text-sm">Source no longer available</p> : <>
            <div>
              <h3 className="break-words font-medium">{quiz.title}</h3>
              <p className="text-sm text-slate-300">{labels[quiz.difficulty]} · {quiz.count} questions · {new Date(quiz.createdAt).toLocaleDateString()}
                {' · '}{quiz.attemptCount} attempts{quiz.latestScore !== null ? ` · Latest score ${quiz.latestScore}%` : ''}</p>
            </div>
            <button type="button" className={actionClass} disabled={!!pending}
              onClick={() => void run('Opening quiz…', () => move('open', quiz.id))}>Open quiz</button>
          </>}
        </li>)}
      </ul>
    </section>}
  </main>;
}
