'use server';

import { createHash } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { geminiClient } from '@/lib/gemini/client';
import { isUuid, safeError } from '@/lib/security/access';
import { reserveQuota } from '@/lib/security/quota';
import { verifySemantics } from '../../lib/ai/semantic-verify.mjs';
import { prepareQuizEvidence, quizConfig, quizLimits, quizPrompt, validateQuiz } from '../../lib/quizzes/quiz.mjs';

const unavailable = { status: 'unavailable', error: 'Quiz or source no longer available.' };

export async function quizWorkspace(action, quizId = null, attemptId = null, answers = null) {
  if (!['library', 'open', 'start', 'resume', 'submit', 'review'].includes(action) ||
      (action !== 'library' && !isUuid(quizId)) ||
      (['start', 'resume', 'submit', 'review'].includes(action) && !isUuid(attemptId)) ||
      (action === 'submit' && (!Array.isArray(answers) || answers.length > 15 ||
        !answers.every((item) => Number.isInteger(item?.questionId) && /^[A-D]$/.test(item.optionId))))) {
    return { status: 'error', error: 'Check your answers and try again.' };
  }
  try {
    const signal = AbortSignal.timeout(6000);
    const supabase = await createClient({ signal });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return unavailable;
    const { data, error } = await supabase.rpc('focusroom_quiz_workspace', {
      p_action: action, p_quiz: quizId, p_attempt: attemptId, p_answers: action === 'submit' ? answers.map(({ questionId, optionId }) => ({ questionId, optionId })) : null,
    }).abortSignal(signal);
    if (error?.code === '42501' || data?.status === 'unavailable') return unavailable;
    if (data?.status === 'attempt_limit') return { status: 'error', error: 'This quiz has reached its attempt limit.' };
    return !error && data?.status === 'ok' ? data : { status: 'error', error: 'Could not complete the quiz operation. Try again.' };
  } catch {
    return { status: 'error', error: 'Could not complete the quiz operation. Try again.' };
  }
}

export async function generateQuiz(input, requestId) {
  const config = quizConfig(input);
  if (!config || !isUuid(requestId)) return { error: 'Check the quiz settings and select up to three documents.' };
  const signal = AbortSignal.timeout(quizLimits.deadlineMs);
  let owner;
  let service;
  let claim;
  try {
    const supabase = await createClient({ signal });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return unavailable;
    owner = user.id;
    const { data, error } = await supabase.rpc('prepare_focusroom_quiz', { p_documents: config.documentIds }).abortSignal(signal);
    if (error) return { error: 'Could not check the selected documents. Try again.' };
    if (data?.status !== 'eligible') return { error: 'One or more selected documents are unavailable or not fully indexed.' };
    const evidence = prepareQuizEvidence(data.items, config);
    if (!evidence) return { error: 'There is not enough distinct evidence. Choose fewer questions, adjust the topic, or select more material.' };

    service = createAdminClient();
    const claimed = await service.rpc('claim_focusroom_quiz', { p_actor: owner, p_request: requestId }).abortSignal(signal);
    if (claimed.error) return { error: 'Could not start quiz generation. Try again.' };
    if (claimed.data?.quizId) return { quizId: claimed.data.quizId };
    claim = claimed.data?.claim;
    if (!claim) return { error: 'Quiz generation is already in progress. Retry the same request shortly.' };

    const check = await supabase.rpc('prepare_focusroom_quiz', { p_documents: config.documentIds }).abortSignal(signal);
    if (check.error || check.data?.status !== 'eligible' ||
        JSON.stringify(check.data.items) !== JSON.stringify(data.items)) return unavailable;
    await reserveQuota(owner, 'quiz_generation', 3, AbortSignal.any([signal, AbortSignal.timeout(3500)]));
    const prompt = quizPrompt(config, evidence);
    const response = await geminiClient.generate({
      ...prompt, config: { ...prompt.config, abortSignal: AbortSignal.any([signal, AbortSignal.timeout(30000)]) },
    });
    if (!response.success) return { error: 'The AI provider could not finish the quiz. Try again.' };
    const questions = validateQuiz(response.text, config, evidence);
    if (!questions) return { error: 'The quiz could not be verified. Try fewer questions or adjust the topic.' };
    const verified = await verifySemantics({ kind: 'quiz', question: config.topic || config.title,
      items: questions.map(item => ({ question: item.text, options: JSON.stringify(item.options),
        correct: item.correct, explanation: item.explanation,
        evidence: evidence.find(source => source.chunkId === item.chunk_id)?.content || '' })),
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      generate: request => geminiClient.generate(request) });
    if (!verified) return { error: 'The quiz could not be verified. Try again.' };
    const rows = new Map(data.items.map((item) => [item.chunk_id, item]));
    const sources = evidence.map((item) => {
      const row = rows.get(item.chunkId);
      return {
        chunk_id: item.chunkId, digest: createHash('sha256').update(item.content).digest('hex'),
        object_id: row.object_id, object_version: row.object_version, page_number: item.pageNumber,
        chunk_index: item.chunkIndex, source_start: item.sourceStart, source_end: item.sourceEnd,
      };
    });
    const fresh = await createClient({ signal });
    const { data: { user: current } } = await fresh.auth.getUser();
    if (current?.id !== owner) return unavailable;
    const { data: identity } = await fresh.auth.getClaims();
    const aal = identity?.claims?.sub === owner ? identity.claims.aal : null;
    if (aal !== 'aal1' && aal !== 'aal2') return unavailable;
    const published = await service.rpc('publish_focusroom_quiz', {
      p_actor: owner, p_aal: aal, p_request: requestId, p_claim: claim, p_title: config.title,
      p_difficulty: config.difficulty, p_format: config.format, p_count: config.count,
      p_documents: config.documentIds, p_questions: questions, p_sources: sources,
    }).abortSignal(signal);
    if (published.error?.code === '42501') return unavailable;
    return isUuid(published.data) ? { quizId: published.data }
      : { error: 'Could not confirm quiz publication. Retry the same request or check your library.' };
  } catch (error) {
    return { error: signal.aborted ? 'Quiz generation timed out. Retry the same request.' : safeError(error, 'Could not generate the quiz. Try again.') };
  } finally {
    if (service && claim) {
      try {
        await service.rpc('release_focusroom_quiz', { p_actor: owner, p_claim: claim }).abortSignal(AbortSignal.timeout(2500));
      } catch { /* The claim expires if release cannot be confirmed. */ }
    }
  }
}

export async function listQuizDocuments() {
  try {
    const signal = AbortSignal.timeout(6000);
    const supabase = await createClient({ signal });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { documents: [], error: unavailable.error };
    const { data, error } = await supabase.rpc('list_focusroom_quiz_documents').abortSignal(signal);
    return error ? { documents: [], error: 'Could not load your indexed documents.' } : { documents: data ?? [] };
  } catch {
    return { documents: [], error: 'Could not load your indexed documents.' };
  }
}
