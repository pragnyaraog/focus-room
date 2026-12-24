export const quizFacts = [
  ['Which container stores Alder samples?', 'Amber jars'],
  ['When does the Birch laboratory open?', 'Tuesday'],
  ['How long should Cedar specimens rest?', 'Four hours'],
  ['What material coats the Delta sensor?', 'Copper'],
  ['Which gas powers the Eider chamber?', 'Helium'],
  ['Where is the Fern reference tile kept?', 'North cabinet'],
  ['What color identifies the Grove warning?', 'Violet'],
  ['Which process closes the Hazel protocol?', 'Cooling'],
  ['Who maintains the Indigo log?', 'Technician'],
  ['How many readings does Juniper require?', 'Seven'],
  ['What shape is the Kelp calibration tile?', 'Triangle'],
  ['Where is the Larch checkpoint located?', 'East gate'],
  ['Which unit tracks the Maple signal?', 'Volts'],
  ['What triggers the Nettle alarm?', 'Pressure'],
  ['How quickly does the Olive motor stop?', 'Two seconds'],
];

export const passages = quizFacts.map(([question, answer], index) =>
  `Study record ${index + 1}. ${question} The recorded answer is ${answer}. Keep this measurement in the laboratory record.`);
export const answerKeyMarker = 'Synthetic assessment explanation';

export function mockQuiz(config, evidence) {
  const questions = [];
  for (const item of evidence) {
    const index = passages.findIndex((passage) => item.text === passage);
    if (index < 0) continue;
    const [text, answer] = quizFacts[index];
    const mcq = config.format === 'mcq' || (config.format === 'mixed' && questions.length < Math.ceil(config.count / 2));
    questions.push({
      text: mcq ? text : `The study record gives ${answer} for item ${index + 1}.`,
      type: mcq ? 'mcq' : 'true_false',
      options: mcq ? [answer, 'Control setting', 'Alternate reading', 'Baseline value'] : ['True', 'False'],
      correct: 'A', explanation: `${answerKeyMarker}. The study record specifies ${answer}.`,
      reference: item.id, excerpt: `The recorded answer is ${answer}.`,
    });
    if (questions.length === config.count) break;
  }
  return { questions };
}
