import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { corpus, queries, measure, vector } from '../../tests/fixtures/retrieval/corpus.mjs';
import { quizFacts, passages, mockQuiz } from '../../tests/fixtures/quizzes/corpus.mjs';
import { mockDeck } from '../../tests/fixtures/flashcards/corpus.mjs';
import { prepareQuizEvidence, quizConfig, validateQuiz } from '../../lib/quizzes/quiz.mjs';
import { prepareDeckEvidence, deckConfig, validateDeck } from '../../lib/flashcards/deck.mjs';
import { packEvidence } from '../../lib/documents/retrieval.mjs';
import { dailyPlan } from '../../lib/revision/plan.mjs';
import { extractDocument } from '../../lib/documents/extraction.mjs';
import { syntheticPdf } from '../../tests/fixtures/documents/pdf.mjs';

const out = { node: process.version, mode: 'synthetic fixtures and mocked SDK', liveGemini: null };
const dot = (a,b) => a.reduce((s,x,i) => s+x*b[i],0);
const results = queries.map(({label,selected,room,query,relevant}) => {
  const rows = corpus.filter(d => d.scope === (room ? 'room' : 'personal') && (!selected || selected.includes(d.key)))
    .flatMap(d => d.passages.map(([content,v],i) => ({
      document_id:d.key, document_title:d.key, chunk_id:d.key+':'+i, chunk_index:i,
      content, source_start:null, page_number:null, similarity:dot(v,query)/Math.sqrt(dot(v,v)*dot(query,query)),
    }))).filter(r => r.similarity >= .55).sort((a,b) => b.similarity-a.similarity);
  return {label, selected, relevant, ranked:packEvidence(rows,5).map(c => c.chunkId)};
});
out.referenceRanking = { ...measure(results), results };
const id = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const pdf = await extractDocument(syntheticPdf(passages), 'application/pdf');
const rows = pdf.chunks.map(({content,page,start,end},i) => ({
  document_id:id,document_title:'Lab',chunk_id:String(i),chunk_index:i,content,page_number:page,source_start:start,source_end:end,
}));
out.ingestion = { pages: pdf.pageCount, exact: rows.filter(r => passages[r.page_number-1] === r.content).length };
const config = { title:'Review', documentIds:[id], count:15, difficulty:'medium' };
const quiz = quizConfig({...config,format:'mcq'});
const deck = deckConfig({...config,style:'mixed'});
const evidence = prepareQuizEvidence(rows,quiz);
const cards = prepareDeckEvidence(rows,deck);
const format = items => items.map(({id,content}) => ({id,text:content}));
const draft = mockQuiz(quiz,format(evidence));
const draftDeck = mockDeck(deck,format(cards));
// Rotate the gold option to exercise all four answer positions.
draft.questions.forEach((q,i) => {
  q.options.splice(i%4,0,q.options.shift());
  q.correct = 'ABCD'[i%4];
});
const questions = validateQuiz(JSON.stringify(draft),quiz,evidence);
const verified = validateDeck(JSON.stringify(draftDeck),deck,cards);
const gold = new Map(quizFacts);
out.quiz = { count:questions.length, correct:questions.filter(q => q.options['ABCD'.indexOf(q.correct)] === gold.get(q.text)).length };
out.deck = { count:verified.length, distinct:new Set(verified.map(c=>c.front)).size,
  supported:verified.filter(c=>gold.get(c.front)===c.back && rows[c.chunk_id].content.includes(c.excerpt)).length };
draft.questions[0].correct='B';
draftDeck.cards[0].back='Unrelated value';
out.negativeControls = { wrongKeyAccepted:!!validateQuiz(JSON.stringify(draft),quiz,evidence),
  wrongBackAccepted:!!validateDeck(JSON.stringify(draftDeck),deck,cards) };
const due = {key:'deck:d', due:4, reviewed:5, difficult:1, new:2};
const weak = {key:'quiz:q',count:5,correct:2,wrong:3,skipped:0,topics:[{id,title:'Lab',answered:5,correct:2}]};
const related = {key:'study:s',documents:[id]};
const unrelated = {key:'study:u',documents:[other]};
const priorities = [
  [[], 'start:notes'], [[weak,due],'deck:d'], [[related,weak],'quiz:q'],
  [[{...due,due:0},weak],'quiz:q'], [[{...due,due:0},unrelated],'deck:d'],
  [[unrelated,related,weak],'study:s',1], [[{...weak,correct:null},related],'quiz:q'],
  [[{...weak,correct:5,wrong:0,topics:[]},related],'study:s'],
];
const plan = resources=>dailyPlan({resources,day:'2026-12-24',activity:{sessions:0},checked:[]});
const topics = [[1,0,false],[2,1,true],[10,7,false],[10,6,true],[10,10,false]];
out.recommendations = { cases:priorities.length, matched:priorities.filter(([r,k,i=0])=>plan(r).tasks[i]?.key===k).length,
  topicCases:topics.length, topicMatched:topics.filter(([answered,correct,expected])=>
    Boolean(plan([{...weak,count:answered,correct,wrong:answered-correct,topics:[{id,answered,correct}]}]).topics.length)===expected).length };

// Run the migration's interval arithmetic with SQLite equivalents for PostgreSQL casts and intervals.
const sql = readFileSync('supabase/migrations/20261216000100_document_flashcards.sql','utf8')
  .split('create function focusroom_security.flashcard_schedule(')[1].split('as $$')[1].split('$$;')[0];
const db = new DatabaseSync(':memory:');
const schedule = db.prepare(sql.replaceAll('::integer','').replace('least(','min(').replace('greatest(','max(')
  .replace("interval '10 minutes'",'600').replace("interval '24 hours'",'86400')
  .replace(/\bp_(days|lapses|now|rating)\b/g,':$1'));
const fixtures = readFileSync('tests/integration/flashcards/postflight.sql','utf8');
const cases = [...fixtures.matchAll(/\((\d+),(\d+),'(again|hard|good|easy)',(\d+),(\d+),(\d+)\)/g)];
out.translatedScheduler = { cases:cases.length, matched:cases.filter(([,days,lapses,rating,d,l,s])=>{
  const r=schedule.get({days:+days,lapses:+lapses,rating,now:0});
  const [interval, misses, seconds] = Object.values(r);
  return interval===+d && misses===+l && seconds===+s;
}).length };
db.close();

// Block network access and substitute only the SDK transport. Keep the production client and graph.
process.env.GEMINI_API_KEY='offline-only';
delete process.env.FOCUSROOM_AI_METRICS;
globalThis.fetch=()=>{throw new Error('Offline evaluation');};
registerHooks({resolve(specifier,context,next){
  if(specifier==='server-only') return next('data:text/javascript,export{}',context);
  if(specifier==='@google/genai') return next('data:text/javascript,export class GoogleGenAI { models=globalThis.mockModels }',context);
  if(specifier==='@/lib/gemini/client') return next(new URL('../../lib/gemini/client.js',import.meta.url).href,context);
  return next(specifier,context);
}});
const {runStudyGraph}=await import('../../lib/langgraph/doubt-solver-graph.js');
let fact;
let active;
globalThis.mockModels={
  async embedContent(){active.embed++;return {embeddings:[{values:vector(1)}]};},
  async countTokens({contents}){if(contents.includes("PRIVATE_CANARY")) active.exposed++;active.count++;return {totalTokens:100};},
  async generateContent({contents}){
    active.generate++;
    if(contents.includes('PRIVATE_CANARY')) active.exposed++;
    return {text:JSON.stringify({status:'answered',sections:[{kind:'document',reference:'E1',text:fact}]})};
  },
};
out.mockGraph={};
for(const mode of ['supported','noMatch','denied','outOfScope','irrelevantHit']){
  const m=out.mockGraph[mode]=active={embed:0,count:0,generate:0,exposed:0,reserved:0,abstained:0,failed:0,validCitations:0,questionSupported:0};
  const times=[];
  for(let i=0;i<20;i++){
    const [question, answer] = quizFacts[i % quizFacts.length];
    fact = 'The recorded answer is '+answer+'.';
    const start=performance.now();
    const content=mode==='outOfScope'?'PRIVATE_CANARY':passages[i % passages.length];
    const result=await runStudyGraph({
      request:{actorId:other,threadId:id,roomId:null},scope:{mode:'selected',documentIds:[id],roomId:null},
      preference:'auto',question:['noMatch','irrelevantHit'].includes(mode)?'What is the weather?':question,
      reserve:async (_,units)=>{m.reserved+=units;},loadPrevious:async()=>({data:null}),
      supabase:{rpc(_,args){return {async abortSignal(){return {data:!args.p_query?
        {status:mode==='denied'?'scope_unavailable':'eligible'}:mode==='noMatch'?{status:'no_relevant_evidence'}:
        {status:'evidence',items:[{document_id:mode==='outOfScope'?other:id,chunk_id:id,content,
          document_title:'Lab',chunk_index:0,page_number:1,source_start:0,source_end:content.length,similarity:.9}]}};}};}},
    });
    times.push(performance.now()-start);
    if(result.status==='failed') m.failed++;
    if(result.validation==='abstained') m.abstained++;
    if(JSON.stringify(result.answer??{}).includes('PRIVATE_CANARY')) m.exposed++;
    const section=result.answer?.sections[0];
    if(section?.chunk_id===id && section.text===fact){
      m.validCitations++;
      if(mode==='supported' && section.text.includes(gold.get(question))) m.questionSupported++;
    }
  }
  times.sort((a,b)=>a-b);
  Object.assign(m,{runs:times.length,p50ms:+times[9].toFixed(3),p95ms:+times[18].toFixed(3)});
}
console.log(JSON.stringify(out,null,2));
assert.equal(out.ingestion.exact,15);
assert.equal(out.quiz.correct,15);
assert.equal(out.deck.supported,15);
assert.equal(out.recommendations.matched,priorities.length);
assert.equal(out.recommendations.topicMatched,topics.length);
assert.ok(cases.length>=10 && cases.length===out.translatedScheduler.matched);
const {supported,noMatch,denied,outOfScope}=out.mockGraph;
assert.equal(supported.validCitations,20);
assert.equal(supported.questionSupported,20);
assert.equal(out.referenceRanking.unauthorized+out.referenceRanking.selectedViolations,0);
assert.equal(out.referenceRanking.recallAt5,1);
assert.equal(out.referenceRanking.mrr,1);
assert.equal(out.referenceRanking.unanswerableWithEvidence,0);
assert.equal(noMatch.abstained,20);
assert.equal(denied.failed+outOfScope.failed,40);
assert.equal(denied.embed+denied.generate+outOfScope.generate+outOfScope.exposed,0);
