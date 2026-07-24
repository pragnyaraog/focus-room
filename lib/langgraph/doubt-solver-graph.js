import { StateGraph, END } from "@langchain/langgraph";
import { createAdminClient } from "@/lib/supabase/admin";
import { geminiClient } from "@/lib/gemini/client";

/**
 * Embeds a text string using Gemini's gemini-embedding-2 model.
 * Returns a 768-dimension float array.
 */
async function embedText(text) {
  const result = await geminiClient.embed({
    contents: text,
    config: { outputDimensionality: 768 },
  });
  if (!result.success) {
    throw new Error(result.reason || "Failed to generate embeddings.");
  }
  return result.values;
}

/**
 * Retrieve node — embeds the question and calls RPCs to fetch matching chunks.
 */
async function retrieve(state) {
  const { question, userId, roomId } = state;

  const supabase = createAdminClient();

  // 1. Get the list of document IDs the user can access
  const { data: accessibleIds, error: accessErr } = await supabase.rpc(
    "get_accessible_document_ids",
    {
      target_user_id: userId,
      target_room_id: roomId || null,
    }
  );

  if (accessErr) {
    console.error("[retrieve] get_accessible_document_ids error:", accessErr);
    return { ...state, context: [], sources: [] };
  }

  if (!accessibleIds || accessibleIds.length === 0) {
    return { ...state, context: [], sources: [] };
  }

  // 2. Embed the question
  const queryEmbedding = await embedText(question);

  // 3. Match chunks via pgvector similarity search
  const { data: chunks, error: matchErr } = await supabase.rpc(
    "match_document_chunks",
    {
      query_embedding: queryEmbedding,
      match_document_ids: accessibleIds,
      match_count: 6,
    }
  );

  if (matchErr) {
    console.error("[retrieve] match_document_chunks error:", matchErr);
    return { ...state, context: [], sources: [] };
  }

  if (!chunks || chunks.length === 0) {
    return { ...state, context: [], sources: [] };
  }

  // 4. Fetch the parent document titles for citations
  const docIds = [...new Set(chunks.map((c) => c.document_id))];
  const { data: docs } = await supabase
    .from("documents")
    .select("id, title")
    .in("id", docIds);

  const docMap = {};
  if (docs) {
    docs.forEach((d) => {
      docMap[d.id] = d.title;
    });
  }

  const context = chunks.map((c) => ({
    content: c.content,
    documentTitle: docMap[c.document_id] || "Unknown Document",
    chunkIndex: c.chunk_index,
  }));

  const sources = [...new Set(context.map((c) => c.documentTitle))];

  return { ...state, context, sources };
}

/**
 * Generate node — uses Gemini to generate a grounded answer from context + history.
 */
async function generate(state) {
  const { question, context, chatHistory, sources } = state;

  // Build context string from retrieved chunks
  let contextBlock = "";
  if (context && context.length > 0) {
    contextBlock = context
      .map(
        (c, i) =>
          `[Source: ${c.documentTitle}, Chunk ${c.chunkIndex + 1}]\n${c.content}`
      )
      .join("\n\n---\n\n");
  }

  // Build conversation history string
  let historyBlock = "";
  if (chatHistory && chatHistory.length > 0) {
    const recentHistory = chatHistory.slice(-10);
    historyBlock = recentHistory
      .map((m) => `${m.sender === "user" ? "Student" : "AI Assistant"}: ${m.content}`)
      .join("\n\n");
  }

  const systemPrompt = `You are a highly knowledgeable AI study assistant for a collaborative study platform called FocusRoom. Your job is to help students understand academic concepts clearly and accurately.

INSTRUCTIONS:
- Provide clear, detailed, and accurate answers to academic questions.
- Use markdown formatting: headings (##, ###), bold (**text**), bullet points, numbered lists, and code blocks where appropriate.
- For mathematical formulas, use LaTeX notation with dollar signs: $inline$ or $$block$$.
- When context from uploaded documents is provided, ground your answers in that context and cite the source document titles.
- If the question cannot be answered from the provided context, use your general knowledge but mention that the answer is from general knowledge.
- If step-by-step derivations or problem-solving steps are appropriate, structure them clearly.
- Keep answers comprehensive but focused. Do not pad with unnecessary filler.
- Maintain conversation continuity by referencing prior messages when relevant.`;

  let userPrompt = "";

  if (contextBlock) {
    userPrompt += `## Retrieved Context from Student's Documents\n\n${contextBlock}\n\n---\n\n`;
  }

  if (historyBlock) {
    userPrompt += `## Conversation History\n\n${historyBlock}\n\n---\n\n`;
  }

  userPrompt += `## Current Question\n\n${question}`;

  const response = await geminiClient.generate({
    contents: userPrompt,
    config: {
      systemInstruction: systemPrompt,
      temperature: 0.4,
      maxOutputTokens: 4096,
    },
  });

  const answerText = response.text || "I was unable to generate an answer. Please try again.";

  // Build citation object if we have sources
  let citation = null;
  if (sources && sources.length > 0) {
    citation = {
      filename: sources[0],
      page: null,
    };
  }

  return { ...state, answer: answerText, citation };
}

/**
 * Builds and returns the compiled LangGraph StateGraph for the doubt solver.
 * The graph is a linear: retrieve → generate flow.
 */
export function buildDoubtSolverGraph() {
  const graphBuilder = new StateGraph({
    channels: {
      question: { value: (a, b) => b ?? a, default: () => "" },
      userId: { value: (a, b) => b ?? a, default: () => "" },
      roomId: { value: (a, b) => b ?? a, default: () => null },
      chatHistory: { value: (a, b) => b ?? a, default: () => [] },
      context: { value: (a, b) => b ?? a, default: () => [] },
      sources: { value: (a, b) => b ?? a, default: () => [] },
      answer: { value: (a, b) => b ?? a, default: () => "" },
      citation: { value: (a, b) => b ?? a, default: () => null },
    },
  });

  graphBuilder.addNode("retrieve", retrieve);
  graphBuilder.addNode("generate", generate);

  graphBuilder.setEntryPoint("retrieve");
  graphBuilder.addEdge("retrieve", "generate");
  graphBuilder.addEdge("generate", END);

  return graphBuilder.compile();
}
