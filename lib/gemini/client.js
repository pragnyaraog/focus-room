import { GoogleGenAI } from "@google/genai";

let aiInstance = null;
function getAi() {
  if (!aiInstance) {
    if (!process.env.GEMINI_API_KEY) {
      console.warn("[geminiClient] Warning: GEMINI_API_KEY is not defined in process.env");
    }
    aiInstance = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return aiInstance;
}

// Generation models to try in sequence
const GENERATION_MODELS = [
  "gemini-flash-latest",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-pro-latest"
];

// Helper to determine status code from the error object or message
function getErrorStatus(err) {
  if (err.status) return err.status;
  
  const msg = err.message || "";
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return 429;
  }
  if (msg.includes("404") || msg.includes("not found") || msg.includes("NOT_FOUND")) {
    return 404;
  }
  return 500;
}

/**
 * Production-ready client for Gemini API interactions with retry and model fallback.
 */
export const geminiClient = {
  /**
   * Generates text content, trying fallback models in sequence if 404 or 429 is encountered.
   *
   * @param {Object} params
   * @param {string|Array} params.contents - Input prompt or conversation blocks
   * @param {Object} [params.config] - Optional configuration like systemInstructions, temperature, etc.
   * @returns {Promise<Object>} Structured result containing output text or failure reasons.
   */
  async generate({ contents, config = {} }) {
    const startTime = Date.now();
    let lastError = null;

    const ai = getAi();

    for (let i = 0; i < GENERATION_MODELS.length; i++) {
      const model = GENERATION_MODELS[i];
      const attemptStart = Date.now();
      
      console.log(`[geminiClient] Attempting generation with model: "${model}" (attempt ${i + 1}/${GENERATION_MODELS.length})`);

      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config,
        });

        const duration = Date.now() - startTime;
        console.log(`[geminiClient] ✓ Success using model: "${model}". Total duration: ${duration}ms`);

        return {
          success: true,
          text: response.text,
          model: model,
          duration: duration,
          response,
        };
      } catch (err) {
        const status = getErrorStatus(err);
        const attemptDuration = Date.now() - attemptStart;
        console.warn(`[geminiClient] ✗ Model "${model}" failed (status: ${status}, duration: ${attemptDuration}ms): ${err.message}`);

        lastError = {
          model,
          status,
          message: err.message,
          error: err,
        };

        // Fallback to the next model only for quota limits (429) or model deprecations (404)
        if (status === 404 || status === 429) {
          if (i < GENERATION_MODELS.length - 1) {
            console.log(`[geminiClient] Retrying with fallback model: "${GENERATION_MODELS[i + 1]}"`);
            continue;
          }
        }
        
        break;
      }
    }

    const totalDuration = Date.now() - startTime;
    console.error(`[geminiClient] All generation models failed. Total duration: ${totalDuration}ms. Last error:`, lastError);

    return {
      success: false,
      provider: "gemini",
      model: lastError?.model || "unknown",
      status: lastError?.status || 500,
      reason: lastError?.message || "All models failed",
      retryable: lastError?.status === 429 || lastError?.status === 404,
    };
  },

  /**
   * Embeds a text string, always using gemini-embedding-2.
   *
   * @param {Object} params
   * @param {string} params.contents - The string to embed.
   * @param {Object} [params.config] - Optional configuration like outputDimensionality.
   * @returns {Promise<Object>} Structured result containing output embedding array or failure reasons.
   */
  async embed({ contents, config = {} }) {
    const startTime = Date.now();
    const model = "gemini-embedding-2";
    const ai = getAi();

    try {
      const response = await ai.models.embedContent({
        model,
        contents,
        config,
      });

      const duration = Date.now() - startTime;
      return {
        success: true,
        values: response.embeddings[0].values,
        model,
        duration,
      };
    } catch (err) {
      const duration = Date.now() - startTime;
      console.error(`[geminiClient] Embedding failed using "${model}" (duration: ${duration}ms):`, err);
      
      return {
        success: false,
        provider: "gemini",
        model,
        status: getErrorStatus(err),
        reason: err.message,
        retryable: true,
      };
    }
  }
};
