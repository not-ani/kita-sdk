import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

interface McpEnvironment {
  [name: string]: string;
}

const apiKey = process.env.KITA_API_KEY;
if (apiKey === undefined || apiKey.length === 0) {
  throw new Error("KITA_API_KEY must be loaded before starting the MCP example");
}

const client = new Client({ name: "kita-underwriter-example", version: "0.0.0" });
const environment: McpEnvironment = { KITA_API_KEY: apiKey };
if (process.env.KITA_API_BASE !== undefined) {
  environment.KITA_API_BASE = process.env.KITA_API_BASE;
}
const transport = new StdioClientTransport({
  command: process.execPath,
  args: ["packages/mcp/dist/index.js"],
  cwd: process.cwd(),
  env: environment,
});

try {
  await client.connect(transport);
  const tools = await client.listTools();
  if (tools.tools.length !== 8) throw new Error(`Expected 8 tools, received ${tools.tools.length}`);

  const result = await client.callTool({
    name: "create_application",
    arguments: { borrowerName: "Northstar Coffee" },
  });
  if (result.isError === true) throw new Error("create_application returned an MCP tool error");
  process.stdout.write(`${JSON.stringify(result.structuredContent, null, 2)}\n`);
} finally {
  await client.close();
}
