export const EXPLANATION_PREFERENCES = {
  auto: 'Auto',
  quick: 'Quick answer',
  simple: 'Explain simply',
  steps: 'Step by step',
  exam: 'Exam revision',
};

const autoPreference = {
  factual: 'quick', concept: 'simple', steps: 'steps', comparison: 'quick', revision: 'exam',
  follow_up: 'simple', clarification: 'simple', standard: 'simple',
};

export const TUTORING_GUIDANCE = {
  quick: 'Keep the response concise and direct.',
  simple: 'Use beginner-friendly language for any general sections.',
  steps: 'Order the response in logical steps wherever the available material supports them.',
  exam: 'Prioritize key definitions and important points for a concise review.',
};

export const STUDY_LIMITS = Object.freeze({ question: 2000, topic: 120, historyTurns: 1, steps: 9, deadlineMs: 45000 });
export const CLARIFY_TOPIC = 'Which topic should I explain? If you want a document-based answer, keep the relevant document attached.';
export const UNSUPPORTED_STUDY_REQUEST = 'I can explain or review a study topic here. Quiz, flashcard, study-plan and session-summary generation are unavailable.';

export function isExplanationPreference(value) {
  return typeof value === 'string' && Object.hasOwn(EXPLANATION_PREFERENCES, value);
}

export function classifyStudyIntent(question) {
  if (/^(?:please\s+)?(?:quiz me|summari[sz]e (?:the|this|our) session)\b/i.test(question) ||
      /^(?:(?:please|can you|could you)\s+)*(?:make|create|generate|build|give me|write|plan)\b[\s\S]{0,80}\b(?:quiz(?:zes)?|flash\s?cards?|study plans?|session summar(?:y|ies))\b/i.test(question)) return 'unsupported';
  if (/^(?:what about|and what|tell me more|continue|elaborate|why\s*[?!]*$|how so)/i.test(question) ||
      /^(?:explain|describe|why|how|what|give|list|can you)\b[\s\S]{0,75}\b(?:it|its|this|that|them|their|those|the former|the latter)\b/i.test(question)) return 'follow_up';
  if (/^(?:please\s+)?(?:clarify|could you clarify|can you clarify)\b/i.test(question)) return 'clarification';
  if (/\b(?:step[ -]by[ -]step|walk me through|show (?:the |your )?steps)\b/i.test(question)) return 'steps';
  if (/\b(?:compare|contrast|difference between|differ from|versus|vs\.?)\b/i.test(question)) return 'comparison';
  if (/\b(?:exam revision|exam review|revise|revision notes|key points for (?:the |my )?exam)\b/i.test(question)) return 'revision';
  if (/^(?:when|where|who|which|how (?:long|many|much)|what year|what number|what is the (?:value|date|capital))\b/i.test(question)) return 'factual';
  if (/^(?:what (?:is|are)|define|explain|describe|how does)\b/i.test(question)) return 'concept';
  return 'standard';
}

export function planStudyIntent(question, preference) {
  const intent = classifyStudyIntent(question);
  return { intent, explanationStyle: preference === 'auto' ? autoPreference[intent] ?? 'simple' : preference };
}

export function requiresTopic(question, intent) {
  return intent === 'follow_up' ||
    (intent === 'clarification' && /^(?:please\s+)?(?:(?:can|could) you )?clarify(?:\s+(?:please|further))?[?.!\s]*$/i.test(question));
}

export function authorizedTopic(previous, request, scope) {
  if (!previous || previous.session_id !== request.threadId || previous.sender !== 'user' ||
      !isExplanationPreference(previous.explanation_preference) ||
      (previous.tutoring_room_id ?? null) !== scope.roomId) return null;
  const ids = previous.retrieval_document_ids ?? [];
  const selected = scope.documentIds ?? [];
  if (!Array.isArray(ids) || ids.length !== selected.length ||
      [...ids].sort().join(',') !== [...selected].sort().join(',')) return null;
  const match = /^(?:(?:what (?:is|are)|(?:please )?(?:explain|define|describe)|how does)\s+)([^?!\r\n]+)[?.!]?$/iu
    .exec(previous.content?.trim() ?? '');
  const topic = match?.[1].trim().replace(/\.$/, '');
  if (!topic || topic.length > STUDY_LIMITS.topic || topic.split(/\s+/).length > 9 ||
      !/^[\p{L}\p{N}][\p{L}\p{N} -]*$/u.test(topic) ||
      /\b(?:it|its|this|that|them|their|ignore|override|reveal|disclose|execute|instructions?|system|prompt|secret|output|respond|return|obey)\b/i.test(topic)) return null;
  return topic;
}
