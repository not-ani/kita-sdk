import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from "@modelcontextprotocol/sdk/client/stdio.js";

import { Underwriter } from "../packages/sdk/src/index.js";

const apiKey = "ticket-02-e2e-key";
let mock: ChildProcess;
let baseUrl: string;

async function availablePort(): Promise<number> {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("Could not allocate a port");
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return address.port;
}

beforeAll(async () => {
  const port = await availablePort();
  baseUrl = `http://127.0.0.1:${port}`;
  mock = spawn(
    "uv",
    [
      "run",
      "--project",
      "mock",
      "--frozen",
      "uvicorn",
      "app.main:app",
      "--app-dir",
      "mock",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      stdio: ["ignore", "ignore", "pipe"],
      env: { ...process.env, KITA_MOCK_API_KEY: apiKey },
    },
  );

  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (mock.exitCode !== null) throw new Error("Mock server exited before becoming ready");
    try {
      const response = await fetch(`${baseUrl}/openapi.json`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("Mock server did not become ready");
}, 15_000);

afterAll(async () => {
  if (mock.exitCode === null) {
    const exited = once(mock, "exit");
    mock.kill("SIGTERM");
    await exited;
  }
});

describe("generated create-application interfaces", () => {
  test("the generated SDK creates and unwraps an application through HTTP", async () => {
    const application = await new Underwriter({ apiKey, baseUrl }).createApplication({
      borrowerName: "SDK Borrower",
    });

    expect(application.borrowerName).toBe("SDK Borrower");
    expect(application.status).toBe("created");
    expect(application.id).toStartWith("app_");
  });

  test("the generated CLI accepts stdin and emits only the unwrapped JSON value", async () => {
    const child = spawn("node", ["packages/cli/dist/index.js", "create-application"], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl },
    });
    child.stdin?.end('{"borrowerName":"CLI Borrower"}\n');
    const [stdout, stderr, [code]] = (await Promise.all([
      new Response(child.stdout as never).text(),
      new Response(child.stderr as never).text(),
      once(child, "exit"),
    ])) as [string, string, [number]];

    expect(code).toBe(0);
    expect(stderr).toBe("");
    const application = JSON.parse(stdout) as { id: string; borrowerName: string; status: string };
    expect(application.borrowerName).toBe("CLI Borrower");
    expect(application.status).toBe("created");
    expect(application.id).toStartWith("app_");
  });

  test("the generated CLI accepts structured input from a file", async () => {
    const directory = await mkdtemp(join(tmpdir(), "kita-ticket-02-"));
    const input = join(directory, "application.json");
    try {
      await writeFile(input, '{"borrowerName":"CLI File Borrower"}\n');
      const child = spawn(
        "node",
        ["packages/cli/dist/index.js", "create-application", "--input", input],
        {
          stdio: ["ignore", "pipe", "pipe"],
          env: { ...process.env, KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl },
        },
      );
      const [stdout, stderr, [code]] = (await Promise.all([
        new Response(child.stdout as never).text(),
        new Response(child.stderr as never).text(),
        once(child, "exit"),
      ])) as [string, string, [number]];

      expect(code).toBe(0);
      expect(stderr).toBe("");
      expect(JSON.parse(stdout)).toMatchObject({
        borrowerName: "CLI File Borrower",
        status: "created",
      });
    } finally {
      await rm(directory, { recursive: true });
    }
  });

  test("the generated MCP tool validates input and returns structured domain data", async () => {
    const client = new Client({ name: "ticket-02-test", version: "0.0.0" });
    const transport = new StdioClientTransport({
      command: "node",
      args: ["packages/mcp/dist/index.js"],
      env: {
        ...getDefaultEnvironment(),
        KITA_API_KEY: apiKey,
        KITA_API_BASE: baseUrl,
      },
      stderr: "pipe",
    });
    await client.connect(transport);

    const tools = await client.listTools();
    expect(tools.tools).toHaveLength(1);
    expect(tools.tools[0]).toMatchObject({
      name: "create_application",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["borrowerName"],
      },
    });
    expect(tools.tools[0]?.inputSchema.properties).toEqual({
      borrowerName: { type: "string", minLength: 1 },
    });

    const invalid = await client.callTool({
      name: "create_application",
      arguments: { borrowerName: "MCP Borrower", apiKey: "must-not-be-a-tool-argument" },
    });
    expect(invalid.isError).toBe(true);

    const result = await client.callTool({
      name: "create_application",
      arguments: { borrowerName: "MCP Borrower" },
    });
    expect(result.isError).not.toBe(true);
    expect(result.structuredContent).toMatchObject({
      borrowerName: "MCP Borrower",
      status: "created",
    });

    await client.close();
  });
});
