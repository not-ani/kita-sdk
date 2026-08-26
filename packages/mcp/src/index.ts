#!/usr/bin/env node

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { Underwriter, UnderwriterError, type UnderwriterOptions } from "@kita-lab/sdk";
import { Ajv, type ValidateFunction } from "ajv";

import {
  executeGeneratedTool,
  toolDefinitions,
  type GeneratedToolInput,
} from "./generated.js";

type GeneratedToolResult = Awaited<ReturnType<typeof executeGeneratedTool>>;

function errorMessage(cause: unknown): string {
  if (cause instanceof UnderwriterError) return JSON.stringify(cause.body);
  return cause instanceof Error ? cause.message : "Unknown MCP tool error";
}

function isStructuredContent(value: GeneratedToolResult): value is GeneratedToolResult & object {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function createMcpServer(options: UnderwriterOptions): Server {
  const server = new Server(
    { name: "kita-underwriter-sdk-lab", version: "0.0.0" },
    { capabilities: { tools: {} } },
  );
  const client = new Underwriter(options);
  const ajv = new Ajv({ allErrors: true, strict: true });
  const validators = new Map<string, ValidateFunction>(
    toolDefinitions.map((tool) => [tool.name, ajv.compile(tool.inputSchema)]),
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: toolDefinitions.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      outputSchema: tool.outputSchema,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const validator = validators.get(request.params.name);
    if (validator === undefined) {
      return {
        isError: true,
        content: [{ type: "text" as const, text: `Unknown tool: ${request.params.name}` }],
      };
    }
    const input = request.params.arguments ?? {};
    if (!validator(input)) {
      return {
        isError: true,
        content: [{ type: "text" as const, text: ajv.errorsText(validator.errors) }],
      };
    }
    try {
      // SAFETY: AJV validated input against the selected tool's generated schema above.
      const validatedInput = input as GeneratedToolInput;
      const result = await executeGeneratedTool(client, request.params.name, validatedInput);
      if (!isStructuredContent(result)) {
        throw new Error("Generated tool returned a non-object result");
      }
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text" as const, text: errorMessage(error) }],
      };
    }
  });
  return server;
}

export async function startMcpServer(): Promise<void> {
  const apiKey = process.env.KITA_API_KEY;
  if (apiKey === undefined || apiKey.length === 0) throw new Error("KITA_API_KEY is required");
  const options: UnderwriterOptions = { apiKey };
  if (process.env.KITA_API_BASE !== undefined) options.baseUrl = process.env.KITA_API_BASE;
  const server = createMcpServer(options);
  await server.connect(new StdioServerTransport());
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await startMcpServer();
}
