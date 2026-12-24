import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import "server-only";
import { geminiClient } from "@/lib/gemini/client";
import { verifySemantics } from "../ai/semantic-verify.mjs";
import { checkRetrievalScope, resolveRetrievalScope, retrieveDocumentEvidence, RETRIEVAL_MESSAGES }
  from "../documents/retrieval.mjs";
import { isUuid } from "../security/access.js";
import { evidenceFingerprints, prepareGroundedAnswer, validateGroundedAnswer } from "../documents/grounded-answer.mjs";
import { authorizedTopic, CLARIFY_TOPIC, isExplanationPreference, planStudyIntent, requiresTopic,
  STUDY_LIMITS, TUTORING_GUIDANCE, UNSUPPORTED_STUDY_REQUEST } from "./study-plan.mjs";

/**
 * @typedef {{actorId: string, threadId: string, roomId: string|null}} StudyRequest
 * @typedef {'auto'|'quick'|'simple'|'steps'|'exam'} ExplanationPreference
 * @typedef {{documentId: string, chunkId: string, documentTitle: string, pageNumber: number|null, chunkIndex: number,
 *   sourceStart: number|null, sourceEnd: number|null, content: string, similarity: number}} StudyEvidence
 * @typedef {{sections: {kind: 'document'|'general', text: string, chunk_id?: string}[],
 *   evidence: {chunk_id: string, digest: string}[]}} StudyAnswer
 * @typedef {{mode: 'personal'|'room'|'selected', roomId: string|null, documentIds: string[]|null}} StudyScope
 */
const StudyState = Annotation.Root({
  /** @type {ReturnType<typeof Annotation<StudyRequest>>} */
  request: Annotation(),
  /** @type {ReturnType<typeof Annotation<string>>} */
  question: Annotation(),
  /** @type {ReturnType<typeof Annotation<string>>} */
  retrievalQuestion: Annotation(),
  /** @type {ReturnType<typeof Annotation<StudyScope>>} */
  scope: Annotation(),
  /** @type {ReturnType<typeof Annotation<ExplanationPreference>>} */
  preference: Annotation(),
  intent: Annotation(),
  explanationStyle: Annotation(),
  /** @type {ReturnType<typeof Annotation<string | undefined>>} */
  topic: Annotation(),
  retrievalStatus: Annotation(),
  /** @type {ReturnType<typeof Annotation<StudyEvidence[]>>} */
  evidence: Annotation(),
  /** @type {ReturnType<typeof Annotation<{text: string, evidence: (StudyEvidence & {id: string})[]} | null>>} */
  draft: Annotation(),
  /** @type {ReturnType<typeof Annotation<StudyAnswer>>} */
  answer: Annotation(),
  /** @type {ReturnType<typeof Annotation<'verified'|'rejected'|'abstained'>>} */
  validation: Annotation(),
  /** @type {ReturnType<typeof Annotation<'running'|'complete'|'failed'|'notice'>>} */
  status: Annotation(),
  error: Annotation(),
  limits: Annotation(),
  trace: Annotation({ reducer: (previous, names) => previous.concat(names), default: () => [] }),
});

const retrievalCanContinue = new Set(["evidence", "no_documents", "no_relevant_evidence"]);
const failed = (error, retrievalStatus) => ({ status: "failed", error, ...(retrievalStatus && { retrievalStatus }) });
const abstain = { status: "complete", validation: "abstained", answer: { sections: [], evidence: [] } };

export async function runStudyGraph({ request, question, scope, preference, supabase, loadPrevious,
  reserve, signal = AbortSignal.timeout(STUDY_LIMITS.deadlineMs), provider = geminiClient }) {
  const bounded = (name, run) => async (state) => {
    signal.throwIfAborted();
    if (state.trace.length >= state.limits.steps) throw new Error("Study graph step limit reached");
    const result = await run(state);
    signal.throwIfAborted();
    return { ...result, trace: [name] };
  };
  const graph = new StateGraph(StudyState)
    .addNode("validate", bounded("validate", (state) => {
      const input = state.request;
      const expected = input && state.scope && resolveRetrievalScope(input.roomId, state.scope.mode === "selected"
        ? { mode: "selected", documentIds: state.scope.documentIds } : undefined);
      if (!isUuid(input?.actorId) || !isUuid(input.threadId) ||
          (input.roomId !== null && !isUuid(input.roomId)) || !expected ||
          expected.mode !== state.scope.mode || expected.roomId !== state.scope.roomId ||
          !isExplanationPreference(state.preference) || typeof state.question !== "string" ||
          !state.question.trim() || state.question.length > state.limits.question) {
        return failed("Could not verify the study request.");
      }
      return { status: "running", retrievalQuestion: state.question };
    }))
    .addNode("plan", bounded("plan", (state) => {
      const plan = planStudyIntent(state.question, state.preference);
      return plan.intent === "unsupported"
        ? { ...plan, status: "notice", error: UNSUPPORTED_STUDY_REQUEST } : plan;
    }))
    .addNode("authorize", bounded("authorize", async (state) => {
      const { status } = await checkRetrievalScope(supabase, state.scope, signal);
      return status === "eligible" || status === "no_documents" ? { retrievalStatus: status }
        : failed(RETRIEVAL_MESSAGES[status], status);
    }))
    .addNode("context", bounded("context", async (state) => {
      if (!requiresTopic(state.question, state.intent)) return {};
      const { data, error } = await loadPrevious(signal);
      if (error) return failed("Could not check the conversation context. Try again.");
      const topic = authorizedTopic(data, state.request, state.scope);
      return topic ? { topic, retrievalQuestion: `${topic}\n${state.question}` }
        : { status: "notice", error: CLARIFY_TOPIC };
    }))
    .addNode("quota", bounded("quota", async (state) => {
      await reserve(signal, state.retrievalStatus === "eligible" ? 4 : 2);
      return {};
    }))
    .addNode("retrieve", bounded("retrieve", async (state) => {
      const result = await retrieveDocumentEvidence({
        supabase, scope: state.scope, question: state.retrievalQuestion, embed: provider.embed, signal,
      });
      return { retrievalStatus: result.status, evidence: result.context ?? [] };
    }))
    .addNode("outcome", bounded("outcome", (state) => {
      if (!retrievalCanContinue.has(state.retrievalStatus)) {
        return failed(RETRIEVAL_MESSAGES[state.retrievalStatus], state.retrievalStatus);
      }
      return state.scope.mode === "selected" && state.retrievalStatus !== "evidence" ? abstain : {};
    }))
    .addNode("generate", bounded("generate", async (state) => {
      const prepared = prepareGroundedAnswer(state.question, state.evidence ?? [], state.scope, {
        topic: state.topic,
        guidance: TUTORING_GUIDANCE[state.explanationStyle] +
          " Provide explanations and revision only. Do not generate quizzes, flashcards, study plans or session summaries.",
      });
      const response = await provider.generate({
        contents: prepared.contents,
        config: { ...prepared.config, abortSignal: AbortSignal.any([signal, AbortSignal.timeout(20000)]) },
      });
      return response?.success ? { draft: { text: response.text, evidence: prepared.evidence } }
        : failed("The AI provider could not respond. Try again.");
    }))
    .addNode("verify", bounded("verify", async (state) => {
      const sections = validateGroundedAnswer(state.draft.text, state.draft.evidence, state.scope);
      if (sections?.length && sections.some((section) => section.kind === "document")) {
        const candidates = sections.filter((section) => section.kind === "document");
        const supported = candidates.length === sections.length && await verifySemantics({
          kind: "answer", question: state.question,
          items: candidates.map((section) => ({ candidate: section.text,
            evidence: state.draft.evidence.find((item) => item.chunkId === section.chunk_id)?.content ?? "" })),
          signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
          generate: (input) => provider.generate(input),
        });
        if (!supported) return { status: "complete", validation: "abstained", draft: null,
          answer: { sections: [], evidence: [] } };
      }
      if (sections === null) return {
        ...failed("The AI response could not be verified. Try rephrasing the question."),
        validation: "rejected", draft: null,
      };
      return {
        status: "complete", validation: sections.length ? "verified" : "abstained", draft: null,
        answer: { sections, evidence: evidenceFingerprints(state.draft.evidence) },
      };
    }))
    .addEdge(START, "validate")
    .addConditionalEdges("validate", (s) => s.status === "running" ? "plan" : END, ["plan", END])
    .addConditionalEdges("plan", (s) => s.status === "running" ? "authorize" : END, ["authorize", END])
    .addConditionalEdges("authorize", (s) => s.status === "running" ? "context" : END, ["context", END])
    .addConditionalEdges("context", (s) => s.status === "running" ? "quota" : END, ["quota", END])
    .addConditionalEdges("quota", (s) => s.retrievalStatus === "eligible" ? "retrieve" : "outcome", ["retrieve", "outcome"])
    .addEdge("retrieve", "outcome")
    .addConditionalEdges("outcome", (s) => s.status === "running" ? "generate" : END, ["generate", END])
    .addConditionalEdges("generate", (s) => s.status === "running" ? "verify" : END, ["verify", END])
    .addEdge("verify", END)
    .compile();
  return graph.invoke({ request, question, scope, preference, limits: STUDY_LIMITS }, {
    signal, recursionLimit: STUDY_LIMITS.steps + 2,
  });
}
