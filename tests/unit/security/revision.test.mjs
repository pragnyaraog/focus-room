import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyPlan } from '../../../lib/revision/plan.mjs';

const facts = (resources = [], checked = [], activity = { days: 0, sessions: 0, typicalMinutes: null }) =>
  ({ day: '2026-12-24', resources, checked, activity });
const quiz = { key: 'quiz:q', title: 'Forces', count: 5, correct: 2, wrong: 2, skipped: 1,
  topics: [{ id: 'doc', title: 'Dynamics', answered: 4, correct: 2 }] };
const deck = { key: 'deck:d', title: 'Forces', due: 4, reviewed: 5, difficult: 2, new: 3 };
const study = { key: 'study:s', documents: ['doc'], title: 'Motion' };

test('cold start is actionable, deterministic, and makes no performance claims', () => {
  const plan = dailyPlan(facts());
  assert.deepEqual(plan, dailyPlan(facts()));
  assert.equal(plan.cold, true);
  assert.deepEqual(plan.topics, []);
  assert.deepEqual(plan.tasks.map(t => t.href), ['/notes', '/doubt-solver', '/notes']);
  assert.equal(plan.minutes, 15);
  assert.equal(plan.completed, 0);
  assert.equal(dailyPlan(facts([], ['start:notes'])).completed, 1);
});

test('due cards, low scores and matched study notes lead the plan', () => {
  const plan = dailyPlan(facts([{ ...study, key: 'study:x', documents: ['other'] }, study, quiz, deck]));
  assert.deepEqual(plan.tasks.slice(0, 3).map(t => t.key), [deck.key, quiz.key, study.key]);
  assert.match(plan.tasks[0].reason, /4 due now.*2 of 5/);
  assert.match(plan.tasks[1].reason, /40%.*2 incorrect.*1 unanswered/);
  assert.deepEqual(plan.topics, [{ title: 'Dynamics', answered: 4, correct: 2 }]);
  assert.equal(plan.due, 4);
  assert.equal(plan.cold, false);
  assert.equal(plan.tasks[0].href, '/flashcards?deck=d');
  assert.equal(plan.tasks[1].href, '/quizzes?quiz=q');
});

test('do not label unattempted, skipped, sparse or exactly 70 percent topics weak', () => {
  const first = { ...quiz, correct: null, wrong: null, skipped: null, topics: [] };
  assert.equal(dailyPlan(facts([first])).cold, true);
  assert.match(dailyPlan(facts([first])).tasks[0].title, /Take quiz/);
  const skipped = { ...quiz, correct: 0, wrong: 0, skipped: 5,
    topics: [{ id: 'doc', title: 'Skipped', answered: 0, correct: 0 }] };
  assert.deepEqual(dailyPlan(facts([skipped])).topics, []);
  const topics = [{ id: 'a', title: 'Threshold', answered: 10, correct: 7 },
    { id: 'b', title: 'Sparse', answered: 1, correct: 0 }];
  assert.deepEqual(dailyPlan(facts([{ ...quiz, topics }])).topics, []);
  const extra = { ...quiz, key: 'quiz:y', topics: [topics[1]] };
  assert.deepEqual(dailyPlan(facts([{ ...quiz, topics }, extra])).topics,
    [{ title: 'Sparse', answered: 2, correct: 0 }]);
});

test('future reviews and perfect scores are not due or weak, completed items survive changing evidence', () => {
  const rows = [{ ...deck, new: 0, due: 0 }, { ...quiz, correct: 5, wrong: 0, skipped: 0, topics: [] }];
  const plan = dailyPlan(facts(rows));
  assert.equal(plan.due, 0);
  assert.ok(plan.tasks.every(t => !/Retake|due cards/.test(t.title)));
  const saved = dailyPlan(facts(rows, ['deck:d', 'quiz:q', 'note:removed']));
  assert.equal(saved.completed, 2);
  assert.ok(saved.tasks.every(t => t.key !== 'note:removed'));
});

test('time budgets use verified activity, bound work and keep quiz practice among due decks', () => {
  const rows = [...Array.from({ length: 6 }, (_, i) => ({ ...deck, due: 15, key: 'deck:' + i })), quiz];
  for (const [sessions, typicalMinutes, expected] of [[2, 100, 25], [3, 4, 20], [4, 32, 30], [6, 120, 40]]) {
    const plan = dailyPlan(facts(rows, [], { sessions, days: 2, typicalMinutes }));
    assert.equal(plan.target, expected);
    assert.ok(plan.minutes <= expected && plan.tasks.length <= 4);
    assert.equal(plan.tasks[1].key, quiz.key);
  }
});

test('saved notes and verified summaries are useful without assessment history', () => {
  const plan = dailyPlan(facts([{ key: 'note:n', title: 'Personal' },
    { key: 'summary:s', title: 'Seminar', messages: 2 }, { key: 'summary:x', title: 'Empty', messages: 0 }]));
  assert.deepEqual(plan.tasks.map(t => t.href), ['/dashboard?summary=s#session-summaries','/notes/n']);
  assert.equal(plan.cold, true);
});

test('a long retake still fits alongside a large due queue on a short day', () => {
  const plan = dailyPlan(facts([{ ...deck, due: 15 }, { ...quiz, count: 15, wrong: 12 }],
    [], { days: 2, sessions: 4, typicalMinutes: 20 }));
  assert.deepEqual(plan.tasks.map(t => [t.key, t.minutes]), [['deck:d', 5], ['quiz:q', 15]]);
  assert.equal(plan.minutes, 20);
});

test('card difficulty points to related materials without calling future cards due or estimating a quiz score', () => {
  const plan = dailyPlan(facts([{ ...deck, due: 0, new: 0, documents: ['doc'] }, study]));
  assert.deepEqual(plan.topics, []);
  assert.equal(plan.due, 0);
  assert.equal(plan.difficultDeck.count, 2);
  assert.equal(plan.tasks[0].key, study.key);
  assert.match(plan.tasks[0].reason, /Again or Hard/);
});
