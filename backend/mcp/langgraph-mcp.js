import { MCPAdapter } from "@langchain/mcp-adapters";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverPath = path.join(__dirname, "server.js");

// The MCP SDK starts the server with almost no environment variables. The server
// also reads backend/.env, but hosts such as Render have no .env file: their
// values exist only in this process, so pass on the ones the tools need.
const SERVER_ENV = [
  "PATH",
  "NODE_ENV",
  "MONGODB_URI",
  "ENCRYPTION_KEY",
  "AUTOMATE_MCP_SECRET",
  "GROQ_API_KEY",
  "GROQ_MODEL",
  "GOOGLE_API_KEY",
  "GEMINI_VISION_MODEL",
  "TAVILY_API_KEY",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REDIRECT_URI",
  "INSTAGRAM_GRAPH_VERSION",
];

export const serverEnv = (source = process.env) =>
  Object.fromEntries(
    SERVER_ENV.filter((name) => source[name]).map((name) => [name, source[name]])
  );

const mcpAdapter = new MCPAdapter({
  servers: {
    automate: {
      transport: "stdio",
      command: process.execPath,
      args: [serverPath],
      env: serverEnv(),
    },
  },
});

export async function getMCPTools() {
  const tools = await mcpAdapter.listTools();

  console.log(
    "Loaded MCP tools:",
    tools.map((tool) => tool.name)
  );

  return tools;
}

export async function closeMCPAdapter() {
  await mcpAdapter.close();
}