"use server";

import { createClient } from "@/lib/supabase/server";
import { buildDoubtSolverGraph } from "@/lib/langgraph/doubt-solver-graph";

/**
 * Creates a new doubt session.
 * @param {string} title - Session title.
 * @param {string|null} roomId - Optional room context.
 * @returns {{ success: boolean, session?: object, error?: string }}
 */
export async function createDoubtSession(title, roomId = null) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { success: false, error: "Not authenticated." };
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
    console.error("[createDoubtSession] error:", error);
    return { success: false, error: error.message };
  }

  return { success: true, session: data };
}

/**
 * Fetches all doubt sessions for the current user.
 * @param {string|null} roomId - Optional room filter.
 * @returns {{ success: boolean, sessions?: object[], error?: string }}
 */
export async function getUserDoubtSessions(roomId = null) {
  const supabase = await createClient();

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
    console.error("[getUserDoubtSessions] error:", error);
    return { success: false, error: error.message };
  }

  return { success: true, sessions: data || [] };
}

/**
 * Fetches all messages for a given doubt session.
 * @param {string} sessionId
 * @returns {{ success: boolean, messages?: object[], error?: string }}
 */
export async function getDoubtSessionMessages(sessionId) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { success: false, error: "Not authenticated." };
  }

  const { data, error } = await supabase
    .from("doubt_messages")
    .select("id, sender, content, created_at")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[getDoubtSessionMessages] error:", error);
    return { success: false, error: error.message };
  }

  return { success: true, messages: data || [] };
}

/**
 * Deletes a doubt session and all its messages.
 * @param {string} sessionId
 * @returns {{ success: boolean, error?: string }}
 */
export async function deleteDoubtSession(sessionId) {
  const supabase = await createClient();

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
    console.error("[deleteDoubtSession] error:", error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Main RAG action: asks a doubt, runs the LangGraph pipeline, and returns user + AI messages.
 *
 * @param {string} sessionId - The doubt session ID.
 * @param {string} question - The user's question.
 * @param {string|null} roomId - Optional room context for document access scoping.
 * @returns {{ success: boolean, userMessage?: object, aiMessage?: object, error?: string }}
 */
export async function askDoubt(sessionId, question, roomId = null) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { success: false, error: "Not authenticated." };
  }

  // 1. Insert the user's question into doubt_messages
  const { data: userMsg, error: userMsgErr } = await supabase
    .from("doubt_messages")
    .insert({
      session_id: sessionId,
      sender: "user",
      content: question,
    })
    .select("id, sender, content, created_at")
    .single();

  if (userMsgErr) {
    console.error("[askDoubt] user message insert error:", userMsgErr);
    return { success: false, error: `Failed to save your question: ${userMsgErr.message}` };
  }

  // 2. Fetch prior conversation history for context
  const { data: history } = await supabase
    .from("doubt_messages")
    .select("sender, content")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true })
    .limit(20);

  // 3. Run the LangGraph RAG flow
  let answer = "";
  let citation = null;

  try {
    const graph = buildDoubtSolverGraph();
    const result = await graph.invoke({
      question,
      userId: user.id,
      roomId: roomId || null,
      chatHistory: history || [],
    });

    answer = result.answer || "I could not generate a response. Please try again.";
    citation = result.citation || null;
  } catch (graphErr) {
    console.error("[askDoubt] LangGraph execution error:", graphErr);
    answer = "An error occurred while processing your question. Please try again.";
  }

  // 4. Build the AI content - include citation metadata inline if present
  let aiContent = answer;

  // 5. Insert the AI's answer into doubt_messages
  const { data: aiMsg, error: aiMsgErr } = await supabase
    .from("doubt_messages")
    .insert({
      session_id: sessionId,
      sender: "ai",
      content: aiContent,
    })
    .select("id, sender, content, created_at")
    .single();

  if (aiMsgErr) {
    console.error("[askDoubt] AI message insert error:", aiMsgErr);
    return {
      success: true,
      userMessage: userMsg,
      aiMessage: {
        id: `local-${Date.now()}`,
        sender: "ai",
        content: aiContent,
        created_at: new Date().toISOString(),
      },
      citation,
      error: "Answer generated but failed to persist.",
    };
  }

  return {
    success: true,
    userMessage: userMsg,
    aiMessage: aiMsg,
    citation,
  };
}
