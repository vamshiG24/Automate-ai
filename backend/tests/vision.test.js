import { test } from "node:test";
import assert from "node:assert/strict";

import { askVisionModels, visionModels } from "../mcp/vision.js";
import { serverEnv } from "../mcp/langgraph-mcp.js";

test("a busy vision model falls back to the next one", async () => {
  const tried = [];
  const answer = await askVisionModels(
    async (model) => {
      tried.push(model);
      if (model === "busy") throw new Error("503 high demand");
      return " a red car ";
    },
    { models: ["busy", "backup"] }
  );
  assert.equal(answer, "a red car");
  assert.deepEqual(tried, ["busy", "backup"]);
});

test("a vision model that hangs is skipped after the time limit", async () => {
  const answer = await askVisionModels(
    (model) => (model === "hangs" ? new Promise(() => {}) : Promise.resolve("ok")),
    { models: ["hangs", "backup"], timeoutMs: 20 }
  );
  assert.equal(answer, "ok");
});

test("when every vision model fails, the user gets a clear message", async () => {
  await assert.rejects(
    askVisionModels(async () => "", { models: ["one", "two"] }),
    /busy right now/
  );
});

test("the preferred vision model comes first and there is always a backup", () => {
  assert.deepEqual(visionModels("gemini-3.5-flash"), ["gemini-3.5-flash", "gemini-2.5-flash"]);
  assert.equal(visionModels("").length, 2);
});

test("the tool server gets the keys it needs and no others", () => {
  const env = serverEnv({ TAVILY_API_KEY: "t", MONGODB_URI: "m", JWT_SECRET: "never", RAZORPAY_KEY_SECRET: "never" });
  assert.deepEqual(env, { TAVILY_API_KEY: "t", MONGODB_URI: "m" });
});
