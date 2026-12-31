// Asks a Gemini vision model about an image, with a time limit and backup models.
// One model can be overloaded (503) or hang, so a slow or failing model is skipped
// and the next one is tried.

const DEFAULT_MODELS = ["gemini-2.5-flash", "gemini-3.5-flash"];

// Two attempts plus the image download must finish before MCP's 60 second limit
export const MODEL_TIMEOUT_MS = 18000;

// The model from .env first, then the backups, without repeats. Two at most.
export const visionModels = (preferred = process.env.GEMINI_VISION_MODEL) =>
  [...new Set([preferred?.trim(), ...DEFAULT_MODELS].filter(Boolean))].slice(0, 2);

// Rejects when a model takes too long to answer
const withTimeout = (promise, ms) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer in ${ms / 1000} seconds`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

/**
 * @param generate  async (model) => text. The real one calls Gemini; tests pass a fake.
 * @returns the first non-empty answer
 */
export const askVisionModels = async (generate, { models = visionModels(), timeoutMs = MODEL_TIMEOUT_MS } = {}) => {
  for (const model of models) {
    try {
      const text = (await withTimeout(generate(model), timeoutMs))?.trim();
      if (text) return text;
      console.error(`Vision model ${model} returned an empty answer`);
    } catch (error) {
      console.error(`Vision model ${model} failed: ${error.message}`);
    }
  }

  throw new Error("The image AI is busy right now. Please try again in a minute.");
};
