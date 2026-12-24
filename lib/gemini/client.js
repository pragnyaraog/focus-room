import 'server-only';

import { GoogleGenAI } from '@google/genai';
import { AccessError } from '../security/access.js';
import { EMBEDDING_DIMENSIONS, isDocumentEmbedding } from '../documents/embeddings.mjs';
import { measured } from './runtime.mjs';

const MODEL = 'gemini-flash-latest';
// Persisted ingestion manifests and SQL retrieval filters require this exact embedding model.
const EMBEDDING_MODEL = 'gemini-embedding-2';
let client;

function getAi() {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || /\s/.test(apiKey)) throw new AccessError(503, 'AI is temporarily unavailable.');
    client = new GoogleGenAI({ apiKey, httpOptions: { retryOptions: { attempts: 1 } } });
  }
  return client;
}

export async function prepareGeneration({ contents, systemInstruction, responseJsonSchema, maxInputTokens,
  maxOutputTokens, signal = AbortSignal.timeout(20000) }) {
  if (typeof contents !== 'string' || !contents.trim() || !Number.isInteger(maxInputTokens) ||
      maxInputTokens < 1 || maxInputTokens > 12000 || !Number.isInteger(maxOutputTokens) ||
      maxOutputTokens < 1 || maxOutputTokens > 8192) throw new AccessError(400, 'Invalid generation limits.');
  const prompt = [systemInstruction, contents, responseJsonSchema && JSON.stringify(responseJsonSchema)]
    .filter(Boolean).join('\n\n');
  if (prompt.length > 64000) throw new AccessError(413, 'The AI input is too long.');
  const countSignal = AbortSignal.any([signal, AbortSignal.timeout(7000)]);
  const { totalTokens } = await measured('count', countSignal, () => getAi().models.countTokens({
    model: MODEL, contents: prompt, config: { abortSignal: countSignal },
  }));
  if (!Number.isSafeInteger(totalTokens) || totalTokens < 1) throw new AccessError(503, 'AI is temporarily unavailable.');
  if (totalTokens > maxInputTokens) throw new AccessError(413, 'The AI input is too long.');
  signal.throwIfAborted();
  const config = { abortSignal: signal, maxOutputTokens, temperature: 0.4 };
  if (systemInstruction) config.systemInstruction = systemInstruction;
  if (responseJsonSchema) Object.assign(config, { responseJsonSchema, responseMimeType: 'application/json' });
  return { model: MODEL, contents, config };
}

export function streamGeneration(request) {
  return measured('stream_open', request.config.abortSignal, () => getAi().models.generateContentStream(request));
}

function failure(error, signal) {
  if (signal.aborted || error?.name === 'TimeoutError') return 'The AI request timed out. Try again.';
  if (error instanceof AccessError) return error.message;
  if (error?.status === 429) return 'The AI provider is busy. Try again later.';
  return 'AI is temporarily unavailable.';
}

export const geminiClient = {
  async generate({ contents, maxInputTokens = 12000, config = {} }) {
    const { systemInstruction, responseJsonSchema, maxOutputTokens = 1024 } = config;
    const signal = AbortSignal.any([config.abortSignal ?? AbortSignal.timeout(20000), AbortSignal.timeout(30000)]);
    try {
      const request = await prepareGeneration({ contents, systemInstruction, responseJsonSchema, maxInputTokens, maxOutputTokens, signal });
      const response = await measured('generate', signal, () => getAi().models.generateContent(request));
      const finish = response.candidates?.[0]?.finishReason;
      if (finish && finish !== 'STOP') return { success: false, reason: 'The AI response was incomplete. Try a shorter request.' };
      const text = response.text;
      if (typeof text === 'string' && text.trim() && text.length <= 64000) return { success: true, text };
      return { success: false, reason: 'The AI returned no usable response.' };
    } catch (error) {
      return { success: false, reason: failure(error, signal) };
    }
  },

  async embed({ contents, config = {} }) {
    const deadline = AbortSignal.timeout(12000);
    const signal = config.abortSignal ? AbortSignal.any([config.abortSignal, deadline]) : deadline;
    try {
      if (typeof contents !== 'string' || !contents.trim() || contents.length > 12000 ||
          (config.outputDimensionality ?? EMBEDDING_DIMENSIONS) !== EMBEDDING_DIMENSIONS) {
        return { success: false, reason: 'Invalid embedding input.' };
      }
      const response = await measured('embed', signal, () => getAi().models.embedContent({
        model: EMBEDDING_MODEL, contents, config: { outputDimensionality: EMBEDDING_DIMENSIONS, abortSignal: signal },
      }));
      const values = response.embeddings?.[0]?.values;
      if (response.embeddings?.length !== 1 || !isDocumentEmbedding(values)) {
        return { success: false, reason: 'Invalid embedding response. Retry the same upload.' };
      }
      return { success: true, values };
    } catch (error) {
      return { success: false, reason: failure(error, signal) };
    }
  },
};
