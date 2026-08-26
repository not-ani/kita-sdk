#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  compileOpenApi,
  compilerVersion,
  schemaToJsonSchema,
  type ContractModel,
  type TypeModel,
} from "./index.js";

const sourceContract = "contracts/golden.openapi.json";
const sourceHeader = `Generated from ${sourceContract} by @kita-lab/compiler v${compilerVersion}. Do not edit.`;

function renderType(type: TypeModel): string {
  if (type.kind === "reference") return type.name;
  if (type.kind === "string") {
    return type.enum === undefined ? "string" : type.enum.map((value) => JSON.stringify(value)).join(" | ");
  }
  if (type.kind === "number" || type.kind === "integer") return "number";
  if (type.kind === "boolean") return "boolean";
  if (type.kind === "array") return `readonly ${renderType(type.items)}[]`;
  return `{ ${type.properties
    .map((property) => `${JSON.stringify(property.name)}${property.required ? "" : "?"}: ${renderType(property.type)}`)
    .join("; ")} }`;
}

function renderSchemas(contract: ContractModel): string {
  return contract.schemas
    .map((schema) => {
      if (schema.type.kind !== "object") {
        return `export type ${schema.name} = ${renderType(schema.type)};`;
      }
      const properties = schema.type.properties
        .map(
          (property) =>
            `  ${JSON.stringify(property.name)}${property.required ? "" : "?"}: ${renderType(property.type)};`,
        )
        .join("\n");
      return `export interface ${schema.name} {\n${properties}\n}`;
    })
    .join("\n\n");
}

function renderSdk(contract: ContractModel): string {
  const methods = contract.operations
    .map((operation) => {
      const request = renderType(operation.request.schema);
      const response = renderType(operation.success.data);
      return `  /** ${operation.description} */
  async ${operation.sdkMethod}(input: ${request}, options: RequestOptions = {}): Promise<${response}> {
    return this.request<${operation.success.envelope}>(
      ${JSON.stringify(operation.path)},
      input,
      options,
    ).then((envelope) => envelope.data);
  }`;
    })
    .join("\n\n");

  return `// ${sourceHeader}

${renderSchemas(contract)}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface UnderwriterOptions {
  apiKey: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
}

export class UnderwriterError extends Error {
  constructor(
    readonly status: number,
    readonly body: ErrorResponse,
  ) {
    super(body.message);
    this.name = "UnderwriterError";
  }
}

export class Underwriter {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImplementation: typeof globalThis.fetch;

  constructor(options: UnderwriterOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? "http://127.0.0.1:8000").replace(/\\\/+$/, "");
    this.fetchImplementation = options.fetch ?? globalThis.fetch;
  }

${methods}

  private async request<TEnvelope>(
    path: string,
    body: unknown,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    const response = await this.fetchImplementation(\`${"${this.baseUrl}"}\${path}\`, {
      method: "POST",
      headers: {
        authorization: \`Bearer ${"${this.apiKey}"}\`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: options.signal,
    });
    const decoded: unknown = await response.json();
    if (!response.ok) {
      throw new UnderwriterError(response.status, decoded as ErrorResponse);
    }
    return decoded as TEnvelope;
  }
}
`;
}

function renderCli(contract: ContractModel): string {
  const definitions = contract.operations.map((operation) => ({
    name: operation.cliCommand,
    operationId: operation.operationId,
    description: operation.description,
    input: "JSON from --input <path> or stdin",
  }));
  const cases = contract.operations
    .map(
      (operation) => `    case ${JSON.stringify(operation.cliCommand)}:
      return client.${operation.sdkMethod}(input as ${renderType(operation.request.schema)});`,
    )
    .join("\n");
  const importedTypes = [...new Set(contract.operations.map((operation) => renderType(operation.request.schema)))];
  return `// ${sourceHeader}

import { Underwriter, type ${importedTypes.join(", type ")} } from "@kita-lab/sdk";

export const commandDefinitions = ${JSON.stringify(definitions, null, 2)} as const;

export async function executeGeneratedCommand(
  client: Underwriter,
  commandName: string,
  input: unknown,
): Promise<unknown> {
  switch (commandName) {
${cases}
    default:
      throw new Error(\`Unknown command: ${"${commandName}"}\`);
  }
}
`;
}

function renderMcp(contract: ContractModel): string {
  const definitions = contract.operations.map((operation) => ({
    name: operation.mcpTool,
    description: operation.description,
    inputSchema: schemaToJsonSchema(contract, operation.request.schema),
    outputSchema: schemaToJsonSchema(contract, operation.success.data),
  }));
  const cases = contract.operations
    .map(
      (operation) => `    case ${JSON.stringify(operation.mcpTool)}:
      return client.${operation.sdkMethod}(input as ${renderType(operation.request.schema)});`,
    )
    .join("\n");
  const importedTypes = [...new Set(contract.operations.map((operation) => renderType(operation.request.schema)))];
  return `// ${sourceHeader}

import { Underwriter, type ${importedTypes.join(", type ")} } from "@kita-lab/sdk";

export const toolDefinitions = ${JSON.stringify(definitions, null, 2)} as const;

export async function executeGeneratedTool(
  client: Underwriter,
  toolName: string,
  input: unknown,
): Promise<unknown> {
  switch (toolName) {
${cases}
    default:
      throw new Error(\`Unknown tool: ${"${toolName}"}\`);
  }
}
`;
}

function renderReference(contract: ContractModel): string {
  const operations = contract.operations
    .map(
      (operation) => `## \`${operation.operationId}\`

${operation.description}

| Surface | Generated interface |
| --- | --- |
| HTTP | \`${operation.method} ${operation.path}\` → \`${operation.success.status}\` |
| SDK | \`underwriter.${operation.sdkMethod}(input)\` |
| CLI | \`kita-underwriter ${operation.cliCommand} [--input <path>]\` |
| MCP | \`${operation.mcpTool}\` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: \`${operation.request.mediaType}\`.
- Consumer result: unwrapped \`${renderType(operation.success.data)}\`.
- Declared errors: ${operation.errors.map((error) => `\`${error.status}\``).join(", ")}.
`,
    )
    .join("\n");
  return `<!-- ${sourceHeader} -->

# Generated operation reference

All surfaces below are projections of the same normalized operation model.

${operations}`;
}

export function generateArtifacts(contract: ContractModel): ReadonlyMap<string, string> {
  return new Map([
    ["packages/sdk/src/generated.ts", renderSdk(contract)],
    ["packages/cli/src/generated.ts", renderCli(contract)],
    ["packages/mcp/src/generated.ts", renderMcp(contract)],
    ["generated/reference/operations.md", renderReference(contract)],
  ]);
}

async function main(): Promise<void> {
  const root = resolve(import.meta.dirname, "../../..");
  const contractDocument: unknown = JSON.parse(await readFile(resolve(root, sourceContract), "utf8"));
  const artifacts = generateArtifacts(compileOpenApi(contractDocument));
  const check = process.argv.includes("--check");
  const stale: string[] = [];

  for (const [path, contents] of artifacts) {
    const target = resolve(root, path);
    if (check) {
      const current = await readFile(target, "utf8").catch(() => undefined);
      if (current !== contents) stale.push(path);
    } else {
      await writeFile(target, contents);
    }
  }
  if (stale.length > 0) {
    throw new Error(`Generated artifacts are stale:\n${stale.join("\n")}`);
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
