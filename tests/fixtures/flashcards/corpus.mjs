import { quizFacts, passages as quizPassages } from '../quizzes/corpus.mjs';

const extra = [
  ['Where is the Pine marker stored?', 'Upper drawer'],
  ['Which salt stabilizes the Quartz buffer?', 'Sodium chloride'],
  ['How deep is the Reed sampling well?', 'Six metres'],
  ['What powers the Spruce instrument?', 'Battery'],
  ['Who signs the Teak inventory log?', 'Supervisor'],
];
const facts = [...quizFacts, ...extra];
export const flashcardPassages = [...quizPassages, ...extra.map(([front, back], index) =>
  `Field entry ${index + 16}. ${front} The recorded answer is ${back}. Record the result before continuing.`)];

export function mockDeck(config, evidence) {
  const cards = [];
  for (const item of evidence) {
    const index = flashcardPassages.indexOf(item.text);
    if (index < 0) continue;
    const [front, back] = facts[index];
    const type = config.style === 'mixed'
      ? cards.length < Math.ceil(config.count / 2) ? 'definition' : 'conceptual' : config.style;
    cards.push({ front, back, type, reference: item.id, excerpt: `The recorded answer is ${back}.` });
    if (cards.length === config.count) break;
  }
  return { cards };
}
