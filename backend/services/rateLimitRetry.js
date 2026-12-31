import { continueAgentGraph } from "./agentGraph.service.js";

// Groq's free tier allows ~8000 tokens per minute for EACH model. When one
// model hits its limit, the other one takes over straight away. Only when both
// are limited do we wait as long as the provider asks. Either way the SAME graph
// continues from its last checkpoint (no duplicate user message, no repeated
// approved action).

const MAX_RATE_LIMIT_RETRIES = 5;

const MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];

// The model that takes over when `model` is rate limited
export const backupModel = (model) => (model === MODELS[1] ? MODELS[0] : MODELS[1]);

// Copy of the agent with another model (works for Mongoose documents too)
const withModel = (agent, model) => ({ ...(agent.toObject?.() ?? agent), model });

export const isRateLimit = (error) =>
  error?.status === 429 || /rate limit/i.test(error?.message || "");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Groq says e.g. "Please try again in 13.88s" or "in 750ms"
const retryDelayMs = (error) => {
  const match = /try again in ([\d.]+)\s*(ms|s)/i.exec(error?.message || "");
  const hinted = match ? Number(match[1]) * (match[2] === "ms" ? 1 : 1000) : 20000;
  return Math.min(Math.max(hinted + 1000, 3000), 65000);
};

// `continueRun` and `wait` can be replaced in tests
export const withRateLimitRetry = async (
  firstCall,
  { agent, threadId, userId, label, continueRun = continueAgentGraph, wait = sleep }
) => {
  const since = Date.now();

  try {
    return await firstCall();
  } catch (error) {
    let lastError = error;
    let current = agent;

    for (let attempt = 1; attempt <= MAX_RATE_LIMIT_RETRIES && isRateLimit(lastError); attempt++) {
      current = withModel(current, backupModel(current.model || MODELS[0]));

      if (attempt === 1) {
        console.warn(`${label}: rate limited, switching to ${current.model}`);
      } else {
        const delay = retryDelayMs(lastError);
        console.warn(`${label}: both models rate limited, retrying in ${Math.round(delay / 1000)}s`);
        await wait(delay);
      }

      try {
        return await continueRun({ agent: current, threadId, userId, since });
      } catch (retryError) {
        lastError = retryError;
      }
    }

    throw lastError;
  }
};
