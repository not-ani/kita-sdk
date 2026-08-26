#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  compileOpenApi,
  compilerVersion,
  schemaToJsonSchema,
  type ContractModel,
  type OperationModel,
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

function renderPath(operation: OperationModel): string {
  if (operation.pathParameters.length === 0) return JSON.stringify(operation.path);
  let path = operation.path.replaceAll("`", "\\`");
  for (const parameter of operation.pathParameters) {
    path = path.replaceAll(`{${parameter.name}}`, `\${encodeURIComponent(${parameter.name})}`);
  }
  return `\`${path}\``;
}

function renderSdk(contract: ContractModel): string {
  const methods = contract.operations
    .map((operation) => {
      const response = renderType(operation.success.data);
      const parameters = [
        ...operation.pathParameters.map(
          (parameter) => `${parameter.name}: ${renderType(parameter.type)}`,
        ),
        ...(operation.request === undefined
          ? []
          : [`input: ${renderType(operation.request.schema)}`]),
        "options: RequestOptions = {}",
      ].join(", ");
      return `  /** ${operation.description} */
  async ${operation.sdkMethod}(${parameters}): Promise<${response}> {
    return this.request<${operation.success.envelope}>(
      ${JSON.stringify(operation.method)},
      ${renderPath(operation)},
      ${operation.request === undefined ? "undefined" : "input"},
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
    method: "GET" | "POST",
    path: string,
    body: unknown,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    const headers: Record<string, string> = {
      authorization: \`Bearer ${"${this.apiKey}"}\`,
    };
    const init: RequestInit = {
      method,
      headers,
      signal: options.signal,
    };
    if (body !== undefined) {
      headers["content-type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    const response = await this.fetchImplementation(\`${"${this.baseUrl}"}\${path}\`, init);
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
    positional: operation.pathParameters.map((parameter) => parameter.name),
    input: operation.request === undefined ? null : "JSON from --input <path> or stdin",
  }));
  const cases = contract.operations
    .map((operation) => {
      const arguments_ = [
        ...operation.pathParameters.map(
          (parameter, index) =>
            `positionalArgument(positionalArguments, ${index}, ${JSON.stringify(parameter.name)})`,
        ),
        ...(operation.request === undefined
          ? []
          : [`input as ${renderType(operation.request.schema)}`]),
      ];
      return `    case ${JSON.stringify(operation.cliCommand)}:
      return client.${operation.sdkMethod}(${arguments_.join(", ")});`;
    })
    .join("\n");
  const importedTypes = [
    ...new Set(
      contract.operations.flatMap((operation) =>
        operation.request?.schema.kind === "reference" ? [operation.request.schema.name] : [],
      ),
    ),
  ];
  return `// ${sourceHeader}

import { Underwriter${importedTypes.map((name) => `, type ${name}`).join("")} } from "@kita-lab/sdk";

export const commandDefinitions = ${JSON.stringify(definitions, null, 2)} as const;

function positionalArgument(
  positionalArguments: readonly string[],
  index: number,
  name: string,
): string {
  const value = positionalArguments[index];
  if (value === undefined) throw new Error(\`Missing positional argument: ${"${name}"}\`);
  return value;
}

export async function executeGeneratedCommand(
  client: Underwriter,
  commandName: string,
  positionalArguments: readonly string[],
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

function operationInputSchema(contract: ContractModel, operation: OperationModel): object {
  if (operation.request !== undefined && operation.pathParameters.length === 0) {
    return schemaToJsonSchema(contract, operation.request.schema);
  }
  if (operation.request !== undefined) {
    throw new Error("Combined path and request inputs are not supported yet");
  }
  return {
    type: "object",
    additionalProperties: false,
    properties: Object.fromEntries(
      operation.pathParameters.map((parameter) => [
        parameter.name,
        schemaToJsonSchema(contract, parameter.type),
      ]),
    ),
    required: operation.pathParameters.map((parameter) => parameter.name),
  };
}

function renderMcp(contract: ContractModel): string {
  const definitions = contract.operations.map((operation) => ({
    name: operation.mcpTool,
    description: operation.description,
    inputSchema: operationInputSchema(contract, operation),
    outputSchema: schemaToJsonSchema(contract, operation.success.data),
  }));
  const cases = contract.operations
    .map((operation) => {
      const pathInputType = `{ ${operation.pathParameters
        .map((parameter) => `${JSON.stringify(parameter.name)}: ${renderType(parameter.type)}`)
        .join("; ")} }`;
      const arguments_ = [
        ...operation.pathParameters.map(
          (parameter) => `(input as ${pathInputType})[${JSON.stringify(parameter.name)}]`,
        ),
        ...(operation.request === undefined
          ? []
          : [`input as ${renderType(operation.request.schema)}`]),
      ];
      return `    case ${JSON.stringify(operation.mcpTool)}:
      return client.${operation.sdkMethod}(${arguments_.join(", ")});`;
    })
    .join("\n");
  const importedTypes = [
    ...new Set(
      contract.operations.flatMap((operation) =>
        operation.request?.schema.kind === "reference" ? [operation.request.schema.name] : [],
      ),
    ),
  ];
  return `// ${sourceHeader}

import { Underwriter${importedTypes.map((name) => `, type ${name}`).join("")} } from "@kita-lab/sdk";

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
| SDK | \`underwriter.${operation.sdkMethod}(${[
        ...operation.pathParameters.map((parameter) => parameter.name),
        ...(operation.request === undefined ? [] : ["input"]),
      ].join(", ")})\` |
| CLI | \`kita-underwriter ${operation.cliCommand}${operation.pathParameters
        .map((parameter) => ` <${parameter.name}>`)
        .join("")}${operation.request === undefined ? "" : " [--input <path>]"}\` |
| MCP | \`${operation.mcpTool}\` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: ${
        operation.request === undefined ? "none." : `\`${operation.request.mediaType}\`.`
      }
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
