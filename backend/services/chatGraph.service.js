import dotenv from "dotenv"
dotenv.config()
import { ChatGroq } from "@langchain/groq";
import {
  StateGraph,
  MessagesAnnotation,
  START,
  END,
} from "@langchain/langgraph";

import { getCheckpointer } from "../config/langgraph-checkpointer.js";

const createModel = (name) =>
  new ChatGroq({
    model: name,
    apiKey: process.env.GROQ_API_KEY,
    maxRetries: 1,
    timeout: 30000,
  });

// The smaller model has its own rate limit and answers when the main one can't
const model = createModel("openai/gpt-oss-120b").withFallbacks([
  createModel("openai/gpt-oss-20b"),
]);

const chatNode = async (state) => {
  const response = await model.invoke(state.messages);

  return {
    messages: [response],
  };
};

const builder = new StateGraph(MessagesAnnotation)
  .addNode("chat", chatNode)
  .addEdge(START, "chat")
  .addEdge("chat", END);

let chatGraphPromise;

export const getChatGraph = async () => {
  if (!chatGraphPromise) {
    chatGraphPromise = (async () => {
      const checkpointer = await getCheckpointer();

      return builder.compile({
        checkpointer,
      });
    })().catch((error) => {
      chatGraphPromise = undefined;
      throw error;
    });
  }

  return chatGraphPromise;
};
