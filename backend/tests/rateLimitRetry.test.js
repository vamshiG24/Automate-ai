import { test } from "node:test";
import assert from "node:assert/strict";

import { withRateLimitRetry } from "../services/rateLimitRetry.js";

const limited = () => Object.assign(new Error("Rate limit reached. Please try again in 13.88s"), { status: 429 });
const agent = { name: "Reader", tools: ["gmail.read"], model: "openai/gpt-oss-120b" };

test("a rate limited agent switches model at once and keeps its permissions", async () => {
  const waits = [];
  const used = [];
  const result = await withRateLimitRetry(async () => { throw limited(); }, {
    agent, label: "test",
    wait: async (ms) => waits.push(ms),
    continueRun: async (options) => { used.push(options.agent); return "done"; },
  });
  assert.equal(result, "done");
  assert.deepEqual(waits, []);
  assert.equal(used[0].model, "openai/gpt-oss-20b");
  assert.deepEqual(used[0].tools, ["gmail.read"]);
});

test("when both models are limited it waits as long as the provider asks", async () => {
  const waits = [];
  let calls = 0;
  await withRateLimitRetry(async () => { throw limited(); }, {
    agent, label: "test",
    wait: async (ms) => waits.push(ms),
    continueRun: async () => { calls += 1; if (calls < 2) throw limited(); return "done"; },
  });
  assert.deepEqual(waits, [14880]);
});

test("other errors are not retried", async () => {
  await assert.rejects(
    withRateLimitRetry(async () => { throw new Error("broken"); }, {
      agent, label: "test", continueRun: async () => assert.fail("must not continue"),
    }),
    /broken/
  );
});
