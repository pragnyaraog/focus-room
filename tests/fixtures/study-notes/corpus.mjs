export function mockStudyNote(format, evidence) {
  const kinds = ['Explanation', 'Key concept', 'Revision point', 'Revision point', 'Definition'];
  return { blocks: evidence.slice(0, format === 'concise' ? 3 : 5).map(({ id, text }, i) => ({
    heading: text.split('.')[0], kind: kinds[i], excerpt: text, reference: id,
  })) };
}
