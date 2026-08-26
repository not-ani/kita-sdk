import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

import { Underwriter, UnderwriterError } from "../packages/sdk/src/index.js";

const apiKey = "ticket-02-e2e-key";
let mock: ChildProcess | undefined;
let baseUrl: string;
const openMcpClients = new Set<Client>();

function childEnvironment(overrides: Record<string, string>): Record<string, string> {
  const environment: Record<string, string> = {};
  for (const name of [
    "PATH",
    "HOME",
    "USERPROFILE",
    "SYSTEMROOT",
    "WINDIR",
    "TMPDIR",
    "TMP",
    "TEMP",
    "LANG",
    "LC_ALL",
  ]) {
    const value = process.env[name];
    if (value !== undefined) environment[name] = value;
  }
  return { ...environment, ...overrides };
}

function isAddressInfo(address: AddressInfo | string | null): address is AddressInfo {
  return address !== null && typeof address !== "string";
}

function waitForExit(child: ChildProcess, timeout: number): Promise<boolean> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.off("exit", handleExit);
      resolve(false);
    }, timeout);
    const handleExit = () => {
      clearTimeout(timer);
      resolve(true);
    };
    child.once("exit", handleExit);
  });
}

async function stopMock(): Promise<void> {
  const child = mock;
  mock = undefined;
  if (
    child === undefined ||
    child.pid === undefined ||
    child.exitCode !== null ||
    child.signalCode !== null
  ) {
    return;
  }
  const gracefulExit = waitForExit(child, 2_000);
  child.kill("SIGTERM");
  if (await gracefulExit) return;
  const forcedExit = waitForExit(child, 2_000);
  child.kill("SIGKILL");
  if (!(await forcedExit)) throw new Error("Mock server did not shut down");
}

function trackedMcpClient(name: string): Client {
  const client = new Client({ name, version: "0.0.0" });
  openMcpClients.add(client);
  return client;
}

async function closeMcpClient(client: Client): Promise<void> {
  openMcpClients.delete(client);
  await client.close();
}

async function availablePort(): Promise<number> {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!isAddressInfo(address)) throw new Error("Could not allocate a port");
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return address.port;
}

beforeAll(async () => {
  const port = await availablePort();
  baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(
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
      env: childEnvironment({ KITA_MOCK_API_KEY: apiKey }),
    },
  );
  mock = child;
  let stderr = "";
  child.stderr?.setEncoding("utf8");
  child.stderr?.on("data", (chunk: string) => {
    stderr += chunk;
  });

  try {
    await new Promise<void>((resolve, reject) => {
      child.once("spawn", resolve);
      child.once("error", reject);
    });
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error("Mock server exited before becoming ready");
      }
      try {
        const response = await fetch(`${baseUrl}/openapi.json`);
        if (response.ok) return;
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error("Mock server did not become ready");
  } catch (error) {
    await stopMock();
    throw new Error(`${error instanceof Error ? error.message : String(error)}\n${stderr}`);
  }
}, 15_000);

afterEach(async () => {
  for (const client of openMcpClients) {
    await client.close().catch(() => undefined);
  }
  openMcpClients.clear();
});

afterAll(stopMock);

async function readyApplication(client: Underwriter, borrowerName: string) {
  const application = await client.createApplication({ borrowerName });
  await client.uploadDocument(application.id, {
    data: new Blob(["financials"]),
    filename: "financials.txt",
    contentType: "text/plain",
  });
  return application;
}

async function completeAssessment(client: Underwriter, applicationId: string) {
  const started = await client.startAssessment(applicationId);
  return completeOperation(client, started.id);
}

async function completeOperation(client: Underwriter, operationId: string) {
  const deadline = Date.now() + 2_000;
  let observed = await client.getOperation(operationId);
  while (observed.status === "pending" && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    observed = await client.getOperation(operationId);
  }
  if (observed.status !== "succeeded") throw new Error("Operation did not succeed");
  return observed;
}

async function runCliCommand(arguments_: readonly string[], commandApiKey = apiKey) {
  const child = spawn("node", ["packages/cli/dist/index.js", ...arguments_], {
    stdio: ["ignore", "pipe", "pipe"],
    env: childEnvironment({ KITA_API_KEY: commandApiKey, KITA_API_BASE: baseUrl }),
  });
  const [stdout, stderr, [code]] = (await Promise.all([
    new Response(child.stdout as never).text(),
    new Response(child.stderr as never).text(),
    once(child, "exit"),
  ])) as [string, string, [number]];
  return { stdout, stderr, code };
}

describe("generated application interfaces", () => {
  test("the generated SDK creates and unwraps an application through HTTP", async () => {
    const application = await new Underwriter({ apiKey, baseUrl }).createApplication({
      borrowerName: "SDK Borrower",
    });

    expect(application.borrowerName).toBe("SDK Borrower");
    expect(application.status).toBe("created");
    expect(application.id).toStartWith("app_");
  });

  test("the generated SDK retrieves applications and exposes normalized HTTP errors", async () => {
    const client = new Underwriter({ apiKey, baseUrl });
    const created = await client.createApplication({ borrowerName: "SDK Read Borrower" });

    await expect(client.getApplication(created.id)).resolves.toEqual(created);

    try {
      await client.getApplication("app_missing");
      throw new Error("Expected getApplication to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(UnderwriterError);
      expect(error).toMatchObject({
        status: 404,
        body: { code: "not_found", message: "Application not found" },
      });
    }
  });

  test("the generated SDK exposes the shared missing-application error", async () => {
    try {
      await new Underwriter({ apiKey, baseUrl }).uploadDocument("app_missing", {
        data: new Blob(["financials"]),
        filename: "financials.txt",
        contentType: "text/plain",
      });
      throw new Error("Expected upload to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(UnderwriterError);
      expect(error).toMatchObject({
        status: 404,
        body: { code: "not_found", message: "Application not found" },
      });
    }
  });

  test("the generated SDK starts and observes an assessment through explicit calls", async () => {
    const client = new Underwriter({ apiKey, baseUrl });
    const notReady = await client.createApplication({ borrowerName: "Not Ready Borrower" });
    try {
      await client.startAssessment(notReady.id);
      throw new Error("Expected startAssessment to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(UnderwriterError);
      expect(error).toMatchObject({
        status: 409,
        body: {
          code: "not_ready",
          message: "Application requires an uploaded document",
        },
      });
    }

    const application = await readyApplication(client, "SDK Assessment Borrower");

    const started = await client.startAssessment(application.id);
    expect(started).toMatchObject({
      applicationId: application.id,
      kind: "assessment",
      status: "pending",
      completionAt: null,
    });

    const deadline = Date.now() + 2_000;
    let observed = await client.getOperation(started.id);
    while (observed.status === "pending" && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      observed = await client.getOperation(started.id);
    }
    expect(observed).toMatchObject({
      id: started.id,
      applicationId: application.id,
      kind: "assessment",
      status: "succeeded",
    });
    expect(observed.completionAt).toBeString();
  });

  test("the generated SDK unwraps credit pictures and preserves public readiness errors", async () => {
    const client = new Underwriter({ apiKey, baseUrl });
    const application = await readyApplication(client, "SDK Credit Borrower");

    await expect(client.getCreditPicture(application.id)).rejects.toMatchObject({
      status: 409,
      body: { code: "not_ready", message: "Credit picture is not ready" },
    });
    await expect(client.getCreditPicture("app_missing")).rejects.toMatchObject({
      status: 404,
      body: { code: "not_found", message: "Application not found" },
    });
    await expect(
      new Underwriter({ apiKey: "invalid", baseUrl }).getCreditPicture(application.id),
    ).rejects.toMatchObject({
      status: 401,
      body: { code: "unauthorized", message: "Invalid API key" },
    });

    await completeAssessment(client, application.id);
    await expect(client.getCreditPicture(application.id)).resolves.toEqual({
      applicationId: application.id,
      annualRevenue: 1_250_000,
      ebitda: 250_000,
      totalDebt: 400_000,
      debtServiceCoverageRatio: 1.75,
      riskRating: "medium",
    });
  });

  test("the public SDK completes the full application-to-memo journey through explicit calls", async () => {
    const client = new Underwriter({ apiKey, baseUrl });

    const application = await client.createApplication({ borrowerName: "Full Journey Borrower" });
    await expect(client.getApplication(application.id)).resolves.toEqual(application);

    const document = await client.uploadDocument(application.id, {
      data: new Blob(["full-journey-financials"]),
      filename: "financials.txt",
      contentType: "text/plain",
    });
    expect(document).toMatchObject({ applicationId: application.id, status: "uploaded" });

    const assessment = await client.startAssessment(application.id);
    expect(assessment).toMatchObject({ kind: "assessment", status: "pending" });
    await expect(completeOperation(client, assessment.id)).resolves.toMatchObject({
      kind: "assessment",
      status: "succeeded",
    });

    await expect(client.getCreditPicture(application.id)).resolves.toMatchObject({
      applicationId: application.id,
      riskRating: "medium",
    });
    await expect(client.getMemo(application.id)).rejects.toMatchObject({
      status: 409,
      body: { code: "not_ready", message: "Credit memo is not ready" },
    });

    const generation = await client.generateMemo(application.id);
    expect(generation).toMatchObject({ kind: "memo", status: "pending" });
    await expect(completeOperation(client, generation.id)).resolves.toMatchObject({
      kind: "memo",
      status: "succeeded",
    });

    const memo = await client.getMemo(application.id);
    expect(memo).toEqual({
      id: `memo_${generation.id.replace(/^op_/, "")}`,
      applicationId: application.id,
      status: "completed",
      summary: "Stable cash flow and moderate leverage require lender review.",
      recommendation: "review",
      generatedAt: expect.any(String),
    });
  });

  test("the generated CLI accepts stdin and emits only the unwrapped JSON value", async () => {
    const child = spawn("node", ["packages/cli/dist/index.js", "create-application"], {
      stdio: ["pipe", "pipe", "pipe"],
      env: childEnvironment({ KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl }),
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
          env: childEnvironment({ KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl }),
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

  test("the generated CLI retrieves by positional identifier and emits HTTP failures", async () => {
    const created = await new Underwriter({ apiKey, baseUrl }).createApplication({
      borrowerName: "CLI Read Borrower",
    });
    const success = spawn(
      "node",
      ["packages/cli/dist/index.js", "get-application", created.id],
      {
        stdio: ["ignore", "pipe", "pipe"],
        env: childEnvironment({ KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl }),
      },
    );
    const [stdout, stderr, [code]] = (await Promise.all([
      new Response(success.stdout as never).text(),
      new Response(success.stderr as never).text(),
      once(success, "exit"),
    ])) as [string, string, [number]];

    expect(code).toBe(0);
    expect(stderr).toBe("");
    expect(JSON.parse(stdout)).toEqual(created);

    const missing = spawn(
      "node",
      ["packages/cli/dist/index.js", "get-application", "app_missing"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        env: childEnvironment({ KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl }),
      },
    );
    const [missingStdout, missingStderr, [missingCode]] = (await Promise.all([
      new Response(missing.stdout as never).text(),
      new Response(missing.stderr as never).text(),
      once(missing, "exit"),
    ])) as [string, string, [number]];

    expect(missingCode).toBe(1);
    expect(missingStdout).toBe("");
    expect(JSON.parse(missingStderr)).toEqual({
      code: "not_found",
      message: "Application not found",
    });
  });

  test("the generated CLI reads a positional file and uploads it", async () => {
    const application = await new Underwriter({ apiKey, baseUrl }).createApplication({
      borrowerName: "CLI Upload Borrower",
    });
    const directory = await mkdtemp(join(tmpdir(), "kita-ticket-04-"));
    const documentPath = join(directory, "statements.pdf");
    try {
      await writeFile(documentPath, "%PDF-cli-financials");
      const child = spawn(
        "node",
        ["packages/cli/dist/index.js", "upload-document", application.id, documentPath],
        {
          stdio: ["ignore", "pipe", "pipe"],
          env: childEnvironment({ KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl }),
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
        applicationId: application.id,
        filename: "statements.pdf",
        contentType: "application/pdf",
        status: "uploaded",
      });
    } finally {
      await rm(directory, { recursive: true });
    }
  });

  test("the generated CLI rejects an unreadable file before making an HTTP request", async () => {
    const child = spawn(
      "node",
      ["packages/cli/dist/index.js", "upload-document", "app_missing", "/does/not/exist.pdf"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        env: childEnvironment({ KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl }),
      },
    );
    const [stdout, stderr, [code]] = (await Promise.all([
      new Response(child.stdout as never).text(),
      new Response(child.stderr as never).text(),
      once(child, "exit"),
    ])) as [string, string, [number]];

    expect(code).toBe(1);
    expect(stdout).toBe("");
    expect(JSON.parse(stderr)).toMatchObject({ code: "cli_error" });
    expect(stderr).not.toContain("not_found");
  });

  test("the generated CLI starts and explicitly retrieves an assessment operation", async () => {
    const application = await readyApplication(
      new Underwriter({ apiKey, baseUrl }),
      "CLI Assessment Borrower",
    );
    const startedCommand = await runCliCommand(["start-assessment", application.id]);
    expect(startedCommand).toMatchObject({ code: 0, stderr: "" });
    const started = JSON.parse(startedCommand.stdout) as { id: string; status: string };
    expect(started.status).toBe("pending");

    const deadline = Date.now() + 2_000;
    let observed: { status: string; completionAt: string | null } | undefined;
    while (Date.now() < deadline) {
      const command = await runCliCommand(["get-operation", started.id]);
      expect(command).toMatchObject({ code: 0, stderr: "" });
      observed = JSON.parse(command.stdout) as { status: string; completionAt: string | null };
      if (observed.status === "succeeded") break;
    }
    expect(observed?.status).toBe("succeeded");
    expect(observed?.completionAt).toBeString();
  });

  test("the generated CLI unwraps credit pictures and emits public readiness errors", async () => {
    const client = new Underwriter({ apiKey, baseUrl });
    const application = await readyApplication(client, "CLI Credit Borrower");

    const notReady = await runCliCommand(["get-credit-picture", application.id]);
    expect(notReady).toMatchObject({ code: 1, stdout: "" });
    expect(JSON.parse(notReady.stderr)).toEqual({
      code: "not_ready",
      message: "Credit picture is not ready",
    });

    const missing = await runCliCommand(["get-credit-picture", "app_missing"]);
    expect(missing).toMatchObject({ code: 1, stdout: "" });
    expect(JSON.parse(missing.stderr)).toEqual({
      code: "not_found",
      message: "Application not found",
    });

    const unauthorized = await runCliCommand(
      ["get-credit-picture", application.id],
      "invalid",
    );
    expect(unauthorized).toMatchObject({ code: 1, stdout: "" });
    expect(JSON.parse(unauthorized.stderr)).toEqual({
      code: "unauthorized",
      message: "Invalid API key",
    });

    await completeAssessment(client, application.id);
    const ready = await runCliCommand(["get-credit-picture", application.id]);
    expect(ready).toMatchObject({ code: 0, stderr: "" });
    expect(JSON.parse(ready.stdout)).toEqual({
      applicationId: application.id,
      annualRevenue: 1_250_000,
      ebitda: 250_000,
      totalDebt: 400_000,
      debtServiceCoverageRatio: 1.75,
      riskRating: "medium",
    });
  });

  test("the generated CLI starts and retrieves a memo without hidden polling", async () => {
    const client = new Underwriter({ apiKey, baseUrl });
    const application = await readyApplication(client, "CLI Memo Borrower");
    await completeAssessment(client, application.id);

    const notReady = await runCliCommand(["get-memo", application.id]);
    expect(notReady).toMatchObject({ code: 1, stdout: "" });
    expect(JSON.parse(notReady.stderr)).toEqual({
      code: "not_ready",
      message: "Credit memo is not ready",
    });

    const generated = await runCliCommand(["generate-memo", application.id]);
    expect(generated).toMatchObject({ code: 0, stderr: "" });
    const operation = JSON.parse(generated.stdout) as { id: string; kind: string; status: string };
    expect(operation).toMatchObject({ kind: "memo", status: "pending" });

    const deadline = Date.now() + 2_000;
    let observed: { status: string } | undefined;
    while (Date.now() < deadline) {
      const command = await runCliCommand(["get-operation", operation.id]);
      expect(command).toMatchObject({ code: 0, stderr: "" });
      observed = JSON.parse(command.stdout) as { status: string };
      if (observed.status === "succeeded") break;
    }
    expect(observed?.status).toBe("succeeded");

    const memo = await runCliCommand(["get-memo", application.id]);
    expect(memo).toMatchObject({ code: 0, stderr: "" });
    expect(JSON.parse(memo.stdout)).toEqual({
      id: `memo_${operation.id.replace(/^op_/, "")}`,
      applicationId: application.id,
      status: "completed",
      summary: "Stable cash flow and moderate leverage require lender review.",
      recommendation: "review",
      generatedAt: expect.any(String),
    });
  });

  test("the generated MCP tool validates input and returns structured domain data", async () => {
    const client = trackedMcpClient("ticket-02-test");
    const transport = new StdioClientTransport({
      command: "node",
      args: ["packages/mcp/dist/index.js"],
      env: {
        ...childEnvironment({ KITA_API_KEY: apiKey, KITA_API_BASE: baseUrl }),
      },
      stderr: "pipe",
    });
    await client.connect(transport);

    const tools = await client.listTools();
    expect(tools.tools).toHaveLength(8);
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

    const created = result.structuredContent as { id: string };
    const retrieved = await client.callTool({
      name: "get_application",
      arguments: { id: created.id },
    });
    expect(retrieved.isError).not.toBe(true);
    expect(retrieved.structuredContent).toEqual(result.structuredContent);

    const missing = await client.callTool({
      name: "get_application",
      arguments: { id: "app_missing" },
    });
    expect(missing.isError).toBe(true);
    expect(missing.content).toEqual([
      {
        type: "text",
        text: JSON.stringify({ code: "not_found", message: "Application not found" }),
      },
    ]);

    const uploadTool = tools.tools.find((tool) => tool.name === "upload_document");
    expect(uploadTool?.inputSchema).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["id", "file"],
      properties: {
        id: { type: "string" },
        file: {
          type: "object",
          additionalProperties: false,
          required: ["filename", "contentType", "base64"],
        },
      },
    });

    const invalidUpload = await client.callTool({
      name: "upload_document",
      arguments: {
        id: "app_missing",
        file: {
          filename: "statements.pdf",
          contentType: "application/pdf",
          base64: "not base64",
        },
      },
    });
    expect(invalidUpload.isError).toBe(true);
    expect(invalidUpload.content).toEqual([
      expect.objectContaining({ type: "text", text: expect.stringContaining("pattern") }),
    ]);

    const uploaded = await client.callTool({
      name: "upload_document",
      arguments: {
        id: created.id,
        file: {
          filename: "statements.pdf",
          contentType: "application/pdf",
          base64: Buffer.from("%PDF-mcp-financials").toString("base64"),
        },
      },
    });
    expect(uploaded.isError).not.toBe(true);
    expect(uploaded.structuredContent).toMatchObject({
      applicationId: created.id,
      filename: "statements.pdf",
      contentType: "application/pdf",
      status: "uploaded",
    });

    const assessmentTool = tools.tools.find((tool) => tool.name === "start_assessment");
    expect(assessmentTool?.inputSchema).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: { id: { type: "string", minLength: 1 } },
    });
    const started = await client.callTool({
      name: "start_assessment",
      arguments: { id: created.id },
    });
    expect(started.isError).not.toBe(true);
    expect(started.structuredContent).toMatchObject({
      applicationId: created.id,
      kind: "assessment",
      status: "pending",
      completionAt: null,
    });

    const operationId = (started.structuredContent as { id: string }).id;
    const deadline = Date.now() + 2_000;
    let observed = await client.callTool({
      name: "get_operation",
      arguments: { id: operationId },
    });
    while (
      (observed.structuredContent as { status?: string } | undefined)?.status === "pending" &&
      Date.now() < deadline
    ) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      observed = await client.callTool({
        name: "get_operation",
        arguments: { id: operationId },
      });
    }
    expect(observed.isError).not.toBe(true);
    expect(observed.structuredContent).toMatchObject({
      id: operationId,
      status: "succeeded",
    });

    const creditTool = tools.tools.find((tool) => tool.name === "get_credit_picture");
    expect(creditTool).toMatchObject({
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id"],
        properties: { id: { type: "string", minLength: 1 } },
      },
      outputSchema: {
        type: "object",
        additionalProperties: false,
        required: [
          "annualRevenue",
          "applicationId",
          "debtServiceCoverageRatio",
          "ebitda",
          "riskRating",
          "totalDebt",
        ],
      },
    });
    const credit = await client.callTool({
      name: "get_credit_picture",
      arguments: { id: created.id },
    });
    expect(credit.isError).not.toBe(true);
    expect(credit.structuredContent).toEqual({
      applicationId: created.id,
      annualRevenue: 1_250_000,
      ebitda: 250_000,
      totalDebt: 400_000,
      debtServiceCoverageRatio: 1.75,
      riskRating: "medium",
    });

    const generateMemoTool = tools.tools.find((tool) => tool.name === "generate_memo");
    expect(generateMemoTool).toMatchObject({
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id"],
        properties: { id: { type: "string", minLength: 1 } },
      },
    });
    const memoTool = tools.tools.find((tool) => tool.name === "get_memo");
    expect(memoTool).toMatchObject({
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id"],
        properties: { id: { type: "string", minLength: 1 } },
      },
      outputSchema: {
        type: "object",
        additionalProperties: false,
        required: [
          "applicationId",
          "generatedAt",
          "id",
          "recommendation",
          "status",
          "summary",
        ],
      },
    });

    const memoNotReady = await client.callTool({
      name: "get_memo",
      arguments: { id: created.id },
    });
    expect(memoNotReady.isError).toBe(true);
    expect(memoNotReady.content).toEqual([
      {
        type: "text",
        text: JSON.stringify({ code: "not_ready", message: "Credit memo is not ready" }),
      },
    ]);

    const generatedMemo = await client.callTool({
      name: "generate_memo",
      arguments: { id: created.id },
    });
    expect(generatedMemo.isError).not.toBe(true);
    expect(generatedMemo.structuredContent).toMatchObject({
      applicationId: created.id,
      kind: "memo",
      status: "pending",
    });
    const memoOperationId = (generatedMemo.structuredContent as { id: string }).id;
    let observedMemo = await client.callTool({
      name: "get_operation",
      arguments: { id: memoOperationId },
    });
    const memoDeadline = Date.now() + 2_000;
    while (
      (observedMemo.structuredContent as { status?: string } | undefined)?.status === "pending" &&
      Date.now() < memoDeadline
    ) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      observedMemo = await client.callTool({
        name: "get_operation",
        arguments: { id: memoOperationId },
      });
    }
    expect(observedMemo.structuredContent).toMatchObject({ status: "succeeded" });

    const memo = await client.callTool({
      name: "get_memo",
      arguments: { id: created.id },
    });
    expect(memo.isError).not.toBe(true);
    expect(memo.structuredContent).toEqual({
      id: `memo_${memoOperationId.replace(/^op_/, "")}`,
      applicationId: created.id,
      status: "completed",
      summary: "Stable cash flow and moderate leverage require lender review.",
      recommendation: "review",
      generatedAt: expect.any(String),
    });

    const notReadyApplication = await client.callTool({
      name: "create_application",
      arguments: { borrowerName: "MCP Credit Not Ready" },
    });
    const notReady = await client.callTool({
      name: "get_credit_picture",
      arguments: { id: (notReadyApplication.structuredContent as { id: string }).id },
    });
    expect(notReady.isError).toBe(true);
    expect(notReady.content).toEqual([
      {
        type: "text",
        text: JSON.stringify({ code: "not_ready", message: "Credit picture is not ready" }),
      },
    ]);

    const missingCredit = await client.callTool({
      name: "get_credit_picture",
      arguments: { id: "app_missing" },
    });
    expect(missingCredit.isError).toBe(true);
    expect(missingCredit.content).toEqual([
      {
        type: "text",
        text: JSON.stringify({ code: "not_found", message: "Application not found" }),
      },
    ]);

    await closeMcpClient(client);

    const unauthorizedClient = trackedMcpClient("ticket-06-unauthorized");
    const unauthorizedTransport = new StdioClientTransport({
      command: "node",
      args: ["packages/mcp/dist/index.js"],
      env: {
        ...childEnvironment({ KITA_API_KEY: "invalid", KITA_API_BASE: baseUrl }),
      },
      stderr: "pipe",
    });
    await unauthorizedClient.connect(unauthorizedTransport);
    const unauthorizedCredit = await unauthorizedClient.callTool({
      name: "get_credit_picture",
      arguments: { id: created.id },
    });
    expect(unauthorizedCredit.isError).toBe(true);
    expect(unauthorizedCredit.content).toEqual([
      {
        type: "text",
        text: JSON.stringify({ code: "unauthorized", message: "Invalid API key" }),
      },
    ]);
    await closeMcpClient(unauthorizedClient);
  });
});
