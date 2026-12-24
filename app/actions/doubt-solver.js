"use server";

import { acquire } from '../../lib/gemini/runtime.mjs';
import { createAdminClient } from "@/lib/supabase/admin";

import { createClient } from "@/lib/supabase/server";
import { runStudyGraph } from "@/lib/langgraph/doubt-solver-graph";
import { AccessError, isUuid, requireActiveRoom, safeError } from "@/lib/security/access";
import { reserveQuota } from "@/lib/security/quota";
import { resolveRetrievalScope, RETRIEVAL_MESSAGES } from "../../lib/documents/retrieval.mjs";

import { isExplanationPreference, STUDY_LIMITS } from "../../lib/langgraph/study-plan.mjs";

async function requireDoubtSession(supabase, actor, sessionId) {
  if (!isUuid(sessionId)) throw new AccessError(400, "Invalid conversation ID.");
  const { data, error } = await supabase.from("doubt_sessions").select("id, room_id")
    .eq("id", sessionId).eq("user_id", actor).maybeSingle();
  if (error || !data) throw new AccessError(403, "Conversation unavailable.");
  if (data.room_id) await requireActiveRoom(supabase, actor, data.room_id);
  return data;
}

/**
 * Creates a new doubt session.
 * @param {string} title - Session title.
 * @param {string|null} roomId - Optional room context.
 * @returns {{ success: boolean, session?: object, error?: string }}
 */
export async function createDoubtSession(title, roomId = null) {
  if (title != null && (typeof title !== "string" || title.length > 180)) {
    return { success: false, error: "Use a conversation title of at most 180 characters." };
  }
  const supabase = await createClient({ signal: AbortSignal.timeout(8000) });

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { success: false, error: "Not authenticated." };
  }

  if (roomId !== null) {
    try {
      await requireActiveRoom(supabase, user.id, roomId);
    } catch (error) {
      return { success: false, error: safeError(error, "Room access could not be checked.") };
    }
  }

  const { data, error } = await supabase
    .from("doubt_sessions")
    .insert({
      user_id: user.id,
      room_id: roomId || null,
      title: title || "New Doubt Session",
    })
    .select("id, title, created_at")
    .single();

  if (error) {
    return { success: false, error: "The conversation operation failed." };
  }

  return { success: true, session: data };
}

/**
 * Fetches all doubt sessions for the current user.
 * @param {string|null} roomId - Optional room filter.
 * @returns {{ success: boolean, sessions?: object[], error?: string }}
 */
export async function getUserDoubtSessions(roomId = null) {
  const supabase = await createClient({ signal: AbortSignal.timeout(8000) });

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { success: false, error: "Not authenticated." };
  }

  let query = supabase
    .from("doubt_sessions")
    .select("id, title, room_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (roomId) {
    query = query.eq("room_id", roomId);
  }

  const { data, error } = await query;

  if (error) {
    return { success: false, error: "The conversation operation failed." };
  }

  return { success: true, sessions: data || [] };
}

/**
 * Fetches all messages for a given doubt session.
 * @param {string} sessionId
 * @returns {{ success: boolean, messages?: object[], error?: string }}
 */
export async function getDoubtSessionMessages(sessionId) {
  const supabase = await createClient({ signal: AbortSignal.timeout(8000) });

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { success: false, error: "Not authenticated." };
  }

  try {
    await requireDoubtSession(supabase, user.id, sessionId);
  } catch (error) {
    return { success: false, error: safeError(error, "Conversation unavailable.") };
  }

  const { data, error } = await supabase
    .from("doubt_messages")
    .select("id, sender, content, created_at, retrieval_document_ids, grounding, citation_count, reply_to_id, answer_revision, explanation_preference")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });

  if (error) {
    return { success: false, error: "The conversation operation failed." };
  }

  return { success: true, messages: data || [] };
}

/**
 * Deletes a doubt session and all its messages.
 * @param {string} sessionId
 * @returns {{ success: boolean, error?: string }}
 */
export async function deleteDoubtSession(sessionId) {
  const supabase = await createClient({ signal: AbortSignal.timeout(8000) });

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { success: false, error: "Not authenticated." };
  }

  const { error } = await supabase
    .from("doubt_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: "The conversation operation failed." };
  }

  return { success: true };
}

const unavailableAnswer = "Could not answer this question. Please try again.";

export async function getDoubtCitation(messageId, revision, position) {
  if (!isUuid(messageId) || !isUuid(revision) || !Number.isInteger(position) || position < 1 || position > 8) {
    return { status: "unavailable" };
  }
  try {
    const supabase = await createClient({ signal: AbortSignal.timeout(8000) });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { status: "unavailable" };
    const { data, error } = await supabase.rpc("read_focusroom_citation", {
      p_message: messageId, p_revision: revision, p_position: position,
    }).abortSignal(AbortSignal.timeout(3500));
    if (error || !data) return { status: "error" };
    return data.status === "available" ? data : { status: "unavailable" };
  } catch {
    return { status: "error" };
  }
}

export async function askDoubt(sessionId, question, selection, preference = "auto") {
  const signal = AbortSignal.timeout(STUDY_LIMITS.deadlineMs);
  try {
    const supabase = await createClient({ signal });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated." };
    if (typeof question !== "string" || !question.trim() || question.length > 2000) {
      return { success: false, error: "Enter a question of 1 to 2,000 characters." };
    }
    const session = await requireDoubtSession(supabase, user.id, sessionId);
    if (!isExplanationPreference(preference)) return { success: false, error: "Choose an explanation mode." };
    return await answerDoubt({ supabase, session, user, question: question.trim(), selection, preference, signal });
  } catch (error) {
    return { success: false, error: signal.aborted ? "The study request timed out. Try again." : safeError(error, unavailableAnswer) };
  }
}

export async function regenerateDoubt(sessionId, messageId) {
  const signal = AbortSignal.timeout(STUDY_LIMITS.deadlineMs);
  if (!isUuid(messageId)) return { success: false, error: "Answer unavailable." };
  try {
    const supabase = await createClient({ signal });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated." };
    const session = await requireDoubtSession(supabase, user.id, sessionId);
    const { data: answer } = await supabase.from("doubt_messages")
      .select("reply_to_id, answer_room_id").eq("id", messageId).eq("session_id", sessionId)
      .eq("sender", "ai").maybeSingle();
    if (!answer?.reply_to_id || (answer.answer_room_id ?? null) !== (session.room_id ?? null)) {
      return { success: false, error: "Answer unavailable." };
    }
    const { data: question } = await supabase.from("doubt_messages")
      .select("id, content, created_at, retrieval_document_ids, explanation_preference, tutoring_room_id").eq("id", answer.reply_to_id)
      .eq("session_id", sessionId).eq("sender", "user").maybeSingle();
    if (!question || (question.explanation_preference && (question.tutoring_room_id ?? null) !== (session.room_id ?? null))) {
      return { success: false, error: "Question unavailable." };
    }
    const selection = question.retrieval_document_ids
      ? { mode: "selected", documentIds: question.retrieval_document_ids } : undefined;
    return await answerDoubt({
      supabase, session, user, question: question.content, selection, replace: messageId, userMessage: question,
      preference: question.explanation_preference ?? "auto", signal,
    });
  } catch (error) {
    return { success: false, error: signal.aborted ? "The study request timed out. Try again." : safeError(error, unavailableAnswer) };
  }
}

async function answerDoubt(input) {
  const release = acquire('doubt:' + input.user.id + ':' + input.session.id);
  if (!release) return { success: false, error: 'Another answer is in progress in this conversation.' };
  try { return await generateAnswer(input); } finally { release(); }
}

async function generateAnswer({ supabase, session, user, question, selection, preference, signal, replace = null, userMessage = null }) {
  const scope = resolveRetrievalScope(session.room_id ?? null, selection);
  if (!scope) return { success: false, retrievalStatus: "scope_unavailable", error: RETRIEVAL_MESSAGES.scope_unavailable };

  const outcome = await runStudyGraph({
    request: { actorId: user.id, threadId: session.id, roomId: scope.roomId },
    question, scope, preference, supabase, signal,
    reserve: (deadline, units) => reserveQuota(user.id, "doubt_solver", units,
      AbortSignal.any([deadline, AbortSignal.timeout(3500)])),
    async loadPrevious(deadline) {
      if (replace && !userMessage?.created_at) return { data: null };
      let previous = supabase.from("doubt_messages")
        .select("session_id, sender, content, retrieval_document_ids, explanation_preference, tutoring_room_id")
        .eq("session_id", session.id).eq("sender", "user");
      if (userMessage?.created_at) previous = previous.lt("created_at", userMessage.created_at);
      return previous.order("created_at", { ascending: false }).order("id", { ascending: false })
        .limit(STUDY_LIMITS.historyTurns).maybeSingle().abortSignal(deadline);
    },
  });
  const { retrievalStatus, answer } = outcome;
  if (outcome.status === "notice") return { success: true, notice: outcome.error, retrievalStatus };
  if (outcome.status !== "complete" || !answer) {
    return { success: false, retrievalStatus, error: outcome.error ?? unavailableAnswer };
  }

  if (!userMessage) {
    const { data, error } = await supabase.from("doubt_messages").insert({
      session_id: session.id, sender: "user", content: question, retrieval_document_ids: scope.documentIds,
      explanation_preference: preference,
    }).select("id, sender, content, created_at, retrieval_document_ids, explanation_preference").single().abortSignal(signal);
    if (error || !data) return { success: false, error: "Failed to save your question." };
    userMessage = data;
  }

  // Recheck verified identity and assurance after generation. The service-only
  // writer independently rechecks the live thread, scope and source snapshots.
  const fresh = await createClient({ signal });
  const { data: { user: current } } = await fresh.auth.getUser();
  if (current?.id !== user.id) return { success: false, error: "Your access changed. Sign in again to continue." };
  const { data: identity } = await fresh.auth.getClaims();
  const aal = identity?.claims?.sub === user.id ? identity.claims.aal : null;
  if (aal !== "aal1" && aal !== "aal2") return { success: false, error: "Your access changed. Sign in again to continue." };

  const { data: aiMessage, error } = await createAdminClient().rpc("publish_focusroom_answer", {
    p_actor: user.id, p_aal: aal, p_question: userMessage.id, p_room: scope.roomId,
    p_sections: answer.sections, p_evidence: answer.evidence, p_replace: replace,
  }).abortSignal(AbortSignal.any([signal, AbortSignal.timeout(5000)]));
  if (error || !aiMessage) {
    return { success: false, error: error?.code === "42501"
      ? "The conversation or its sources are no longer available."
      : "Could not confirm that the answer was saved. Check the conversation before retrying." };
  }
  return { success: true, retrievalStatus, userMessage, aiMessage };
}
