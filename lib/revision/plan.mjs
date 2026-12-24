// Only the authenticated RPC supplies facts. Completion never changes evidence of learning.
const starters = [
  ['notes', 'Choose one topic', 'Write down what you already know and one question to check.', 5, '/notes'],
  ['documents', 'Pick a study source', 'Open or upload a document and find the section that answers your question.', 5, '/doubt-solver'],
  ['recall', 'Try active recall', 'Close the material, write three points from memory, then check them.', 5, '/notes'],
].map(([id, title, reason, minutes, href]) => ({ key: 'start:' + id, title, reason, minutes, href, rank: 0 }));

function weakSources(quizzes) {
  const totals = new Map();
  for (const quiz of quizzes) {
    if (quiz.correct == null) continue;
    for (const row of quiz.topics) {
      const t = totals.get(row.id) ?? { id: row.id, title: row.title, answered: 0, correct: 0 };
      t.answered += row.answered;
      t.correct += row.correct;
      totals.set(row.id, t);
    }
  }
  return [...totals.values()].filter(t => t.answered >= 2 && t.correct * 10 < t.answered * 7)
    .sort((a, b) => a.correct / a.answered - b.correct / b.answered || b.answered - a.answered || a.id.localeCompare(b.id));
}

export function dailyPlan({ resources, activity, checked, day }) {
  const quizzes = resources.filter(r => r.key.startsWith('quiz:'));
  const decks = resources.filter(r => r.key.startsWith('deck:'));
  const weak = weakSources(quizzes);
  const difficult = decks.filter(d => d.difficult > 0 && d.reviewed >= d.difficult)
    .sort((a, b) => b.difficult - a.difficult);
  const done = new Set(checked);
  const target = activity.sessions >= 3 && activity.typicalMinutes > 0
    ? Math.min(40, Math.max(20, Math.round(activity.typicalMinutes / 5) * 5)) : 25;
  const candidates = [];
  for (const row of resources) {
    const { key, title } = row;
    const [kind, id] = key.split(':');
    const add = (rank, minutes, label, reason, href) =>
      candidates.push({ key, title: label + ' · ' + title, reason, rank, minutes, href });
    if (kind === 'deck') {
      const history = row.difficult ? ' Latest ratings include Again or Hard on ' + row.difficult + ' of ' + row.reviewed + ' reviewed cards.' : '';
      if (row.due) add(1000 + row.due + row.difficult, Math.min(10, Math.max(3, row.due)),
        'Review due cards', row.due + ' due now.' + history, '/flashcards?deck=' + id);
      else if (row.new) add(450, Math.min(10, Math.max(3, row.new)), 'Learn new cards',
        row.new + ' not yet reviewed.' + history, '/flashcards?deck=' + id);
      else if (done.has(key)) add(0, 5, 'Review cards', 'No cards currently due.', '/flashcards?deck=' + id);
    } else if (kind === 'quiz') {
      const href = '/quizzes?quiz=' + id;
      const minutes = Math.max(5, row.count);
      if (row.correct == null) add(500, minutes, 'Take quiz', 'Get a first recorded score.', href);
      else {
        const score = Math.round(row.correct * 1000 / row.count) / 10;
        const reason = 'Latest score ' + score + '% · ' + row.wrong + ' incorrect · ' + row.skipped + ' unanswered.';
        if (row.wrong || row.skipped) add((row.wrong ? 800 : 600) - score, minutes, 'Retake quiz', reason, href);
        else if (done.has(key)) add(0, minutes, 'Quiz practice', reason, href);
      }
    } else if (kind === 'study') {
      const match = weak.find(t => row.documents.includes(t.id));
      const relatedDeck = difficult.find(d => d.documents?.some(doc => row.documents.includes(doc)));
      add(match ? 675 : relatedDeck ? 575 : 350, 5, 'Review study note', match
        ? 'Uses the same source as missed questions on ' + match.title + '.'
        : relatedDeck ? 'Shares a source with ' + relatedDeck.title + ', where you rated cards Again or Hard.'
          : 'Explain one key point, then check the cited excerpt.', '/notes?study=' + id);
    } else if (kind === 'note') {
      add(300, 5, 'Recall from notes', 'Write a short explanation before checking your note.', '/notes/' + id);
    } else if (kind === 'summary' && row.messages) {
      add(375, 5, 'Revisit session', 'Choose one discussion point and check it against your materials.',
        '/dashboard?summary=' + id + '#session-summaries');
    }
  }

  const available = candidates.filter(c => c.rank > 0);
  if (!available.length) {
    if (resources.length) candidates.push(starters[2]);
    else candidates.push(...starters);
  }
  for (const task of starters) if (done.has(task.key) && !candidates.includes(task)) candidates.push(task);

  // Keep checked tasks visible across refreshes. Reserve one early slot for a quiz when several decks are due.
  const sorted = candidates.sort((a, b) => b.rank - a.rank);
  const quiz = sorted.find(t => t.key.startsWith('quiz:') && t.rank >= 500);
  if (quiz && sorted.indexOf(quiz) > 1) sorted.splice(1, 0, ...sorted.splice(sorted.indexOf(quiz), 1));
  // A short day can still fit a full retake when the first deck is split into a smaller review.
  if (quiz?.rank >= 500 && sorted[0]?.rank >= 1000 && sorted[0].minutes + quiz.minutes > target) {
    const block = target - quiz.minutes;
    sorted[0] = { ...sorted[0], minutes: block, reason: sorted[0].reason + ' Start with a ' + block + '-minute review.' };
  }
  const tasks = [];
  let minutes = 0;
  for (const task of [...sorted.filter(t => done.has(t.key)), ...sorted.filter(t => !done.has(t.key))]) {
    if (tasks.length >= 4 || minutes + task.minutes > target) continue;
    tasks.push({ ...task, done: done.has(task.key) });
    minutes += task.minutes;
  }
  tasks.sort((a, b) => Number(a.done) - Number(b.done));
  return {
    day, tasks, minutes, target, completed: tasks.filter(t => t.done).length,
    topics: weak.slice(0, 3).map(({ title, answered, correct }) => ({ title, answered, correct })),
    days: activity.days, sessions: activity.sessions,
    difficultDeck: difficult.length ? { title: difficult[0].title, count: difficult[0].difficult, reviewed: difficult[0].reviewed } : null,
    due: decks.reduce((n, d) => n + d.due, 0),
    cold: !quizzes.some(q => q.correct != null) && !decks.some(d => d.reviewed),
  };
}
