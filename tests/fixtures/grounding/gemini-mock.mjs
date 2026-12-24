// Preload only for the isolated local browser suite. No provider request leaves this process.
import { Server } from 'node:http';
import { mockStudyNote } from '../study-notes/corpus.mjs';
import { mockDeck } from '../flashcards/corpus.mjs';
import { mockQuiz } from '../quizzes/corpus.mjs';
import { passage } from './documents.mjs';
import { TUTORING_GUIDANCE } from '../../../lib/langgraph/study-plan.mjs';

if (process.env.FOCUSROOM_GROUNDING_MOCK !== 'isolated-local' ||
    process.env.FOCUSROOM_APP_ORIGIN !== 'http://127.0.0.1:3000' ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== 'http://127.0.0.1:54321') {
  // The launcher itself inherits the preload before it configures the Next child.
  if (process.argv[1]?.includes('/next/dist/bin/next')) {
    throw new Error('Grounding mock requires the isolated loopback launcher');
  }
} else {
  if (!process.env.FOCUSROOM_GROUNDING_NONCE) throw new Error('Missing isolated mock challenge');
  const emit = Server.prototype.emit;
  Server.prototype.emit = function emitWithMockProbe(event, ...args) {
    if (event === 'request' && args[0].url === '/__focusroom_grounding_mock') {
      const [request, response] = args;
      const verified = request.headers['x-focusroom-grounding-mock'] === process.env.FOCUSROOM_GROUNDING_NONCE;
      response.writeHead(verified ? 204 : 404, { 'Cache-Control': 'no-store' }).end();
      return true;
    }
    return emit.call(this, event, ...args);
  };

  const fetchReal = globalThis.fetch;
  process.env.GEMINI_API_KEY = 'isolated-synthetic-key';
  globalThis.fetch = async (input, init) => {
    const url = new URL(input?.url ?? input);
    if (url.hostname !== 'generativelanguage.googleapis.com') return fetchReal(input, init);
    if (decodeURIComponent(url.pathname).endsWith(':countTokens')) return Response.json({ totalTokens: 150 });
    if (/:(?:embedContent|batchEmbedContents)$/.test(decodeURIComponent(url.pathname))) {
      return Response.json({ embeddings: [{ values: [1, ...Array(767).fill(0)] }] });
    }
    if (decodeURIComponent(url.pathname).endsWith(':generateContent')) {
      const body = JSON.parse(init?.body ?? await input.clone().text());
      const request = JSON.parse(body.contents[0].parts[0].text);
      if (['answer','quiz','flashcards'].includes(request.kind) && Array.isArray(request.items)) {
        const text = JSON.stringify({ valid: true, checks: request.items.map(() => true) });
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text }] } }] });
      }
      if (Array.isArray(request.sessionChat)) {
        const picks = request.sessionChat.slice(0, 12).map(({ reference, text }, i) =>
          ({ reference, excerpt: text.slice(0, 300), kind: ['concept','discussion','topic','review'][i % 4] }));
        const text = JSON.stringify({ picks });
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text }] } }] });
      }
      if (request.studyNoteFormat) {
        const text = JSON.stringify(mockStudyNote(request.studyNoteFormat, request.untrustedEvidence));
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text }] } }] });
      }
      if (request.flashcardConfiguration) {
        const text = JSON.stringify(mockDeck(request.flashcardConfiguration, request.untrustedEvidence));
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text }] } }] });
      }
      if (request.configuration) {
        const text = JSON.stringify(mockQuiz(request.configuration, request.untrustedEvidence));
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text }] } }] });
      }
      if (['What is Project Alder?', 'Explain its advantages.'].includes(request.question)) {
        const instructions = body.systemInstruction?.parts?.map(({ text }) => text).join('') ?? '';
        const isFollowUp = request.question === 'Explain its advantages.';
        if (!instructions.includes(TUTORING_GUIDANCE.steps) ||
            (isFollowUp && request.previousTopic !== 'Project Alder')) {
          return Response.json({ error: { message: 'Synthetic tutoring route mismatch' } }, { status: 400 });
        }
      }
      const evidence = request.untrustedEvidence.find(({ text }) => text.includes(passage));
      const text = JSON.stringify(evidence ? { status: 'answered',
        sections: [{ kind: 'document', text: passage, reference: evidence.id }] }
        : { status: 'insufficient_evidence', sections: [] });
      return Response.json({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text }] } }] });
    }
    throw new Error('Unexpected synthetic provider operation');
  };
}
