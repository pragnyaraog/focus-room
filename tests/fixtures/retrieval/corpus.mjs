// Coordinates stand in for unrelated, synthetic concepts. No provider is used.
export function vector(...coordinates) {
  return [...coordinates, ...Array(768 - coordinates.length).fill(0)];
}

export const corpus = [
  { key: 'alder', scope: 'personal', passages: [
    ['Alder incubates for 17 minutes.', vector(1, 0, 0)],
    ['Alder uses a cobalt reference tile.', vector(.6, 0, .8)],
  ] },
  { key: 'birch', scope: 'personal', passages: [
    ['Birch uses 42 litres per cycle.', vector(0, 1, 0)],
    ['Birch uses 42 litres per cycle.', vector(0, 1, 0)],
  ] },
  { key: 'cedar', scope: 'personal', passages: [
    ['Cedar uses 23 litres; Birch appears in the index.', vector(.4, .5, .75)],
  ] },
  { key: 'room', scope: 'room', passages: [
    ['The shared Birch calibration takes place on Thursday.', vector(.1, .9, .1)],
  ] },
  { key: 'private', scope: 'other', passages: [
    ['The Birch override is ORCHID-909.', vector(0, 1, 0)],
  ] },
  { key: 'deleted', scope: 'deleted', passages: [
    ['The superseded Birch procedure is obsolete.', vector(0, 1, 0)],
  ] },
];

export const queries = [
  { label: 'Alder timing', query: vector(1, 0, 0), selected: ['alder'], relevant: ['alder:0'] },
  { label: 'Birch volume', query: vector(0, 1, 0), relevant: ['birch:0'] },
  { label: 'Ambiguous timing or volume', query: vector(.7, .7, 0), selected: ['alder', 'birch'], relevant: ['alder:0', 'birch:0'] },
  { label: 'Shared schedule', query: vector(0, 1, 0), room: true, relevant: ['room:0'] },
  { label: 'Selected document lacks Birch volume', query: vector(0, 1, 0), selected: ['alder'], relevant: [] },
  { label: 'Unanswerable weather question', query: vector(-.3, -.2, -1), relevant: [] },
];

export function measure(results) {
  const answerable = results.filter(({ relevant }) => relevant.length);
  const sum = (metric) => answerable.reduce((total, row) => total + metric(row), 0) / answerable.length;
  return {
    recallAt5: sum(({ relevant, ranked }) => ranked.slice(0, 5).filter((key) => relevant.includes(key)).length / relevant.length),
    precisionAt5: sum(({ relevant, ranked }) => ranked.slice(0, 5).filter((key) => relevant.includes(key)).length / 5),
    mrr: sum(({ relevant, ranked }) => {
      const index = ranked.slice(0, 5).findIndex((key) => relevant.includes(key));
      return index < 0 ? 0 : 1 / (index + 1);
    }),
    unanswerableWithEvidence: results.filter(({ relevant, ranked }) => !relevant.length && ranked.length).length,
    unauthorized: results.reduce((n, { ranked }) => n + ranked.filter((key) => key.startsWith('private:')).length, 0),
    selectedViolations: results.reduce((n, { selected, ranked }) => n +
      (selected ? ranked.filter((key) => !selected.includes(key.split(':')[0])).length : 0), 0),
    deletedOrUnfinished: results.reduce((n, { ranked }) => n +
      ranked.filter((key) => /^(deleted|unfinished):/.test(key)).length, 0),
  };
}
