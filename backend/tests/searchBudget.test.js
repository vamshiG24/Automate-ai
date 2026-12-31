import { test } from "node:test";
import assert from "node:assert/strict";

import { countSearches, searchBudgetUsed } from "../services/searchBudget.js";

const search = { tool_calls: [{ name: "web_search" }] };
const other = { tool_calls: [{ name: "read_email" }] };

test("the search budget is used up after two searches", () => {
  const messages = [{ role: "user" }, search, {}, other, {}];
  assert.equal(searchBudgetUsed(messages, 0), false);
  assert.equal(searchBudgetUsed([...messages, search, {}], 0), true);
});

test("searches from earlier user messages don't count", () => {
  const messages = [{ role: "user" }, search, search, { role: "user" }, search];
  assert.equal(countSearches(messages, 3), 1);
});
