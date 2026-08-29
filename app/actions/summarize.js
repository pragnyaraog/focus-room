"use server";

import { geminiClient } from "@/lib/gemini/client";

/** Max characters before chunked summarization kicks in */
const CHUNK_THRESHOLD = 6000;
/** Size of each chunk when splitting long documents */
const CHUNK_SIZE = 5000;
/** Overlap between chunks to maintain context */
const CHUNK_OVERLAP = 200;

const SUMMARY_FORMAT = `
# Summary

## Overview
<Short paragraph explaining the topic>

## Key Points
• <Bullet list of the most important points>

## Important Concepts
<Explain the major concepts briefly>

## Definitions / Formulas
<Include only if definitions or formulas are present in the source. Omit section header if not applicable.>

## Quick Revision Notes
<Concise bullet points for revision>
`.trim();

/** Build the system prompt used for every Gemini call. */
function buildSystemPrompt() {
  return `You are an expert academic study assistant. Your job is to produce concise, well-structured markdown summaries of study notes.

Rules:
- Preserve all important technical terms, formulas, and code blocks exactly as they appear.
- Use proper markdown: headings (##, ###), bold (**text**), bullet points, numbered lists, and fenced code blocks (\`\`\`).
- For mathematical formulas use LaTeX inside $ ... $ (inline) or $$ ... $$ (block).
- Be precise and academic. Do not add opinion or padding.
- Return only markdown — no preamble, no "here is your summary" phrase.`;
}

/**
 * Split text into overlapping chunks to handle very long notes.
 * @param {string} text
 * @returns {string[]}
 */
function splitIntoChunks(text) {
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + CHUNK_SIZE, text.length);
    chunks.push(text.slice(start, end));
    if (end >= text.length) break;
    start = end - CHUNK_OVERLAP;
  }
  return chunks;
}

/**
 * Summarize a single piece of text via Gemini.
 * @param {string} text - The note content to summarize.
 * @param {string} title - Note title for context.
 * @param {string} subject - Subject for context.
 * @returns {Promise<{success: boolean, summary?: string, error?: string}>}
 */
async function summarizeSingle(text, title, subject) {
  const userPrompt = `Summarize the following study notes in the exact markdown format shown below.

Note Title: ${title || "Untitled Note"}
Subject: ${subject || "General"}

---NOTE START---
${text}
---NOTE END---

Return your response in this exact format:
${SUMMARY_FORMAT}`;

  const result = await geminiClient.generate({
    contents: userPrompt,
    config: {
      systemInstruction: buildSystemPrompt(),
      temperature: 0.3,
      maxOutputTokens: 2048,
    },
  });

  if (!result.success) {
    return {
      success: false,
      error: result.reason || "Gemini failed to generate the summary.",
    };
  }

  return { success: true, summary: result.text };
}

/**
 * Combine multiple chunk summaries into a single final summary.
 * @param {string[]} chunkSummaries
 * @param {string} title
 * @param {string} subject
 * @returns {Promise<{success: boolean, summary?: string, error?: string}>}
 */
async function combineSummaries(chunkSummaries, title, subject) {
  const combined = chunkSummaries
    .map((s, i) => `### Part ${i + 1}\n${s}`)
    .join("\n\n---\n\n");

  const userPrompt = `The following are summaries of different sections of a long study document.
Merge them into a single coherent summary using the exact markdown format below.
Eliminate repetitions but preserve all unique key points, formulas, and concepts.

Note Title: ${title || "Untitled Note"}
Subject: ${subject || "General"}

---SECTION SUMMARIES START---
${combined}
---SECTION SUMMARIES END---

Return your response in this exact format:
${SUMMARY_FORMAT}`;

  const result = await geminiClient.generate({
    contents: userPrompt,
    config: {
      systemInstruction: buildSystemPrompt(),
      temperature: 0.3,
      maxOutputTokens: 3000,
    },
  });

  if (!result.success) {
    return {
      success: false,
      error: result.reason || "Gemini failed to combine the summaries.",
    };
  }

  return { success: true, summary: result.text };
}

/**
 * Main Server Action: summarize a note.
 *
 * @param {Object} params
 * @param {string} params.content - The full note content.
 * @param {string} [params.title]   - Note title for context.
 * @param {string} [params.subject] - Note subject for context.
 * @returns {Promise<{success: boolean, summary?: string, error?: string}>}
 */
export async function summarizeNote({ content, title = "", subject = "" }) {
  // Guard: empty note
  if (!content || content.trim().length < 20) {
    return {
      success: false,
      error:
        "Your note is empty or too short to summarize. Add some content first!",
    };
  }

  const text = content.trim();

  // Retrieve user to send notification
  let user = null;
  try {
    const { createClient: createSupabaseClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseClient();
    const { data } = await supabase.auth.getUser();
    user = data?.user;
  } catch (_) {}

  const sendNotification = async (summaryText) => {
    if (!user) return;
    try {
      const { createNotification } = await import("@/app/actions/notifications");
      await createNotification({
        recipientId: user.id,
        type: "ai_summary",
        title: "🤖 AI Summary Completed",
        body: `Your summary for "${title || 'Untitled Note'}" is ready.`,
      });
    } catch (err) {
      console.warn("[summarizeNote] Notification error:", err);
    }
  };

  // Short note — single Gemini call
  if (text.length <= CHUNK_THRESHOLD) {
    console.log(
      `[summarizeNote] Single-pass summary (${text.length} chars)`
    );
    const result = await summarizeSingle(text, title, subject);
    if (result.success) {
      await sendNotification(result.summary);
    }
    return result;
  }

  // Long note — chunk → summarize each → combine
  const chunks = splitIntoChunks(text);
  console.log(
    `[summarizeNote] Long note (${text.length} chars) → ${chunks.length} chunks`
  );

  const chunkSummaries = [];
  for (let i = 0; i < chunks.length; i++) {
    console.log(`[summarizeNote] Summarizing chunk ${i + 1}/${chunks.length}`);
    const result = await summarizeSingle(chunks[i], title, subject);
    if (!result.success) {
      return result; // propagate first failure immediately
    }
    chunkSummaries.push(result.summary);
  }

  // If only one chunk ended up being processed, return it directly
  if (chunkSummaries.length === 1) {
    await sendNotification(chunkSummaries[0]);
    return { success: true, summary: chunkSummaries[0] };
  }

  console.log(`[summarizeNote] Combining ${chunkSummaries.length} chunk summaries`);
  const finalResult = await combineSummaries(chunkSummaries, title, subject);
  if (finalResult.success) {
    await sendNotification(finalResult.summary);
  }
  return finalResult;
}
