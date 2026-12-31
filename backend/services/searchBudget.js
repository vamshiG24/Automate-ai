// Every model call resends all earlier search results, so repeated searches use
// up the provider's tokens-per-minute limit quickly. Two are enough to answer.
export const MAX_SEARCHES = 2;

// How many web searches were made since the user's latest message
export const countSearches = (messages, lastHumanIndex) =>
  messages
    .slice(lastHumanIndex + 1)
    .flatMap((message) => message?.tool_calls || [])
    .filter((call) => call.name === "web_search").length;

export const searchBudgetUsed = (messages, lastHumanIndex) =>
  countSearches(messages, lastHumanIndex) >= MAX_SEARCHES;
