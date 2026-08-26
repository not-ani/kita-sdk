#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  analyzeOpenApiCompatibility,
  compileOpenApi,
  compilerVersion,
  renderCompatibilityJson,
  renderCompatibilityMarkdown,
  schemaToJsonSchema,
  type ContractModel,
  type OperationModel,
  type TypeModel,
} from "./index.js";
import type { JsonObject, JsonValue } from "./subset.js";

const sourceContract = "contracts/golden.openapi.json";
const reconstructedContract = "docs/kita-underwriter-reconstructed.openapi.yaml";
const sourceHeader = `Generated from ${sourceContract} by @kita-lab/compiler v${compilerVersion}. Do not edit.`;

function renderType(type: TypeModel): string {
  if (type.kind === "reference") return type.name;
  if (type.kind === "binary") return "Blob";
  if (type.kind === "nullable") return `${renderType(type.type)} | null`;
  if (type.kind === "string") {
    return type.enum === undefined ? "string" : type.enum.map((value) => JSON.stringify(value)).join(" | ");
  }
  if (type.kind === "number" || type.kind === "integer") return "number";
  if (type.kind === "boolean") return "boolean";
  if (type.kind === "array") return `ReadonlyArray<${renderType(type.items)}>`;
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

function renderMethodParameters(operation: OperationModel): string {
  const requestParameter =
    operation.request === undefined
      ? []
      : operation.request.kind === "json"
        ? [`input: ${renderType(operation.request.schema)}`]
        : ["file: FileInput"];
  return [
    ...operation.pathParameters.map(
      (parameter) => `${parameter.name}: ${renderType(parameter.type)}`,
    ),
    ...requestParameter,
    "options: RequestOptions = {}",
  ].join(", ");
}

function renderSdk(contract: ContractModel): string {
  const methods = contract.operations
    .map((operation) => {
      const response = renderType(operation.success.data);
      const requestMethod =
        operation.request === undefined
          ? "request"
          : operation.request.kind === "json"
            ? "requestJson"
            : "requestMultipart";
      const requestArguments =
        operation.request === undefined
          ? "undefined, {},"
          : operation.request.kind === "json"
            ? "input,"
            : `file, ${JSON.stringify(operation.request.file.name)},`;
      return `  /** ${operation.description} */
  async ${operation.sdkMethod}(${renderMethodParameters(operation)}): Promise<${response}> {
    return this.${requestMethod}<${operation.success.envelope}>(
      ${JSON.stringify(operation.method)},
      ${renderPath(operation)},
      ${requestArguments}
      options,
    ).then((envelope) => envelope.data);
  }`;
    })
    .join("\n\n");

  const fileInput = contract.operations.some((operation) => operation.request?.kind === "multipart")
    ? `
export interface FileInput {
  data: Blob;
  filename: string;
  contentType: string;
}
`
    : "";

  return `// ${sourceHeader}

${renderSchemas(contract)}
${fileInput}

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
    this.baseUrl = (options.baseUrl ?? "http://127.0.0.1:8000").replace(/\\/+$/, "");
    this.fetchImplementation = options.fetch ?? globalThis.fetch;
  }

${methods}

  private requestJson<TEnvelope, TBody extends object = object>(
    method: "GET" | "POST",
    path: string,
    body: TBody,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    return this.request(
      method,
      path,
      JSON.stringify(body),
      { "content-type": "application/json" },
      options,
    );
  }

  private requestMultipart<TEnvelope>(
    method: "GET" | "POST",
    path: string,
    file: FileInput,
    fieldName: string,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    const body = new FormData();
    body.append(fieldName, new Blob([file.data], { type: file.contentType }), file.filename);
    return this.request(method, path, body, {}, options);
  }

  private async request<TEnvelope>(
    method: "GET" | "POST",
    path: string,
    body: BodyInit | undefined,
    headers: Record<string, string>,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    const requestInit: RequestInit = {
      method,
      headers: { authorization: \`Bearer ${"${this.apiKey}"}\`, ...headers },
      signal: options.signal,
    };
    if (body !== undefined) requestInit.body = body;
    const response = await this.fetchImplementation(\`${"${this.baseUrl}"}\${path}\`, requestInit);
    const decoded = await response.json();
    if (!response.ok) {
      // SAFETY: Error responses are defined by the generated contract as ErrorResponse.
      throw new UnderwriterError(response.status, decoded as ErrorResponse);
    }
    // SAFETY: TEnvelope is selected from the generated operation's declared success envelope.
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
    pathParameters: operation.pathParameters.map((parameter) => parameter.name),
    input: operation.request?.kind ?? null,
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
          : operation.request.kind === "json"
            ? [`input as ${renderType(operation.request.schema)}`]
            : ["input as FileInput"]),
      ];
      return `    case ${JSON.stringify(operation.cliCommand)}:
${operation.request === undefined ? "" : "      // SAFETY: The selected generated command owns this input contract.\n"}      return client.${operation.sdkMethod}(${arguments_.join(", ")});`;
    })
    .join("\n");
  const importedTypes = [
    ...new Set(
      contract.operations.flatMap((operation) =>
        operation.request === undefined
          ? []
          : operation.request.kind === "multipart"
            ? ["FileInput"]
            : operation.request.schema.kind === "reference"
              ? [operation.request.schema.name]
              : [],
      ),
    ),
  ];
  const generatedInput = [...importedTypes, "undefined"].join(" | ");
  return `// ${sourceHeader}

import { Underwriter${importedTypes.map((name) => `, type ${name}`).join("")} } from "@kita-lab/sdk";

export type GeneratedCommandInput = ${generatedInput};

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
  input: GeneratedCommandInput,
) {
  switch (commandName) {
${cases}
    default:
      throw new Error(\`Unknown command: ${"${commandName}"}\`);
  }
}
`;
}

function operationInputSchema(contract: ContractModel, operation: OperationModel): JsonObject {
  const base64Pattern = "^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$";
  if (operation.request === undefined) {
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
  if (operation.request.kind === "json") {
    if (operation.pathParameters.length > 0) {
      throw new Error("Combined path and JSON inputs are not supported yet");
    }
    return schemaToJsonSchema(contract, operation.request.schema);
  }
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      ...Object.fromEntries(
        operation.pathParameters.map((parameter) => [
          parameter.name,
          schemaToJsonSchema(contract, parameter.type),
        ]),
      ),
      file: {
        type: "object",
        additionalProperties: false,
        properties: {
          filename: { type: "string", minLength: 1 },
          contentType: { type: "string", minLength: 1 },
          base64: { type: "string", pattern: base64Pattern },
        },
        required: ["filename", "contentType", "base64"],
      },
    },
    required: [...operation.pathParameters.map((parameter) => parameter.name), "file"],
  };
}

function renderMcp(contract: ContractModel): string {
  const inputType = (operation: OperationModel): string => {
    if (operation.request?.kind === "json") return renderType(operation.request.schema);
    const fields = operation.pathParameters
      .map((parameter) => `${JSON.stringify(parameter.name)}: ${renderType(parameter.type)}`)
      .join("; ");
    if (operation.request?.kind === "multipart") {
      return `{ ${fields}${fields.length === 0 ? "" : "; "}file: McpFileInput }`;
    }
    return fields.length === 0 ? "Record<never, never>" : `{ ${fields} }`;
  };
  const definitions = contract.operations.map((operation) => ({
    name: operation.mcpTool,
    description: operation.description,
    inputSchema: operationInputSchema(contract, operation),
    outputSchema: schemaToJsonSchema(contract, operation.success.data),
  }));
  const cases = contract.operations
    .map((operation) => {
      const pathInputType = inputType(operation);
      const pathArguments = operation.pathParameters.map(
        (parameter) => `(input as ${pathInputType})[${JSON.stringify(parameter.name)}]`,
      );
      if (operation.request === undefined) {
        return `    case ${JSON.stringify(operation.mcpTool)}:
${pathArguments.length === 0 ? "" : "      // SAFETY: AJV validates input against this tool's generated schema before dispatch.\n"}      return client.${operation.sdkMethod}(${pathArguments.join(", ")});`;
      }
      if (operation.request.kind === "json") {
        const arguments_ = [
          ...pathArguments,
          `input as ${renderType(operation.request.schema)}`,
        ];
        return `    case ${JSON.stringify(operation.mcpTool)}:
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      return client.${operation.sdkMethod}(${arguments_.join(", ")});`;
      }
      const multipartPathArguments = operation.pathParameters.map(
        (parameter) => `multipartInput.${parameter.name}`,
      );
      return `    case ${JSON.stringify(operation.mcpTool)}: {
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      const multipartInput = input as ${pathInputType};
      const bytes = Buffer.from(multipartInput.file.base64, "base64");
      if (bytes.toString("base64") !== multipartInput.file.base64) {
        throw new Error("base64 must use the canonical padded representation");
      }
      return client.${operation.sdkMethod}(${[
        ...multipartPathArguments,
        `{
        data: new Blob([Uint8Array.from(bytes)]),
        filename: multipartInput.file.filename,
        contentType: multipartInput.file.contentType,
      }`,
      ].join(", ")});
    }`;
    })
    .join("\n");
  const importedTypes = [
    ...new Set(
      contract.operations.flatMap((operation) =>
        operation.request?.kind === "json" && operation.request.schema.kind === "reference"
          ? [operation.request.schema.name]
          : [],
      ),
    ),
  ];
  const generatedInput = [
    ...new Set(contract.operations.map(inputType)),
  ].join(" | ");
  const hasMultipart = contract.operations.some((operation) => operation.request?.kind === "multipart");
  return `// ${sourceHeader}

${hasMultipart ? 'import { Buffer } from "node:buffer";\n' : ""}
import { Underwriter${importedTypes.map((name) => `, type ${name}`).join("")} } from "@kita-lab/sdk";

${hasMultipart ? `interface McpFileInput {
  filename: string;
  contentType: string;
  base64: string;
}
` : ""}

export type GeneratedToolInput = ${generatedInput};

export const toolDefinitions = ${JSON.stringify(definitions, null, 2)} as const;

export async function executeGeneratedTool(
  client: Underwriter,
  toolName: string,
  input: GeneratedToolInput,
) {
  switch (toolName) {
${cases}
    default:
      throw new Error(\`Unknown tool: ${"${toolName}"}\`);
  }
}
`;
}

function renderOperationReference(contract: ContractModel): string {
  const operations = contract.operations
    .map(
      (operation) => `## \`${operation.operationId}\`

${operation.description}

| Fact | Contract value |
| --- | --- |
| HTTP | \`${operation.method} ${operation.path}\` |
| Tag | \`${operation.tag}\` |
| Authentication | \`${operation.authentication.name}\` ${operation.authentication.type.toUpperCase()} ${operation.authentication.scheme} |
| Path inputs | ${
        operation.pathParameters.length === 0
          ? "None"
          : operation.pathParameters
              .map((parameter) => `\`${parameter.name}: ${renderType(parameter.type)}\` (required)`)
              .join(", ")
      } |
| Request | ${
        operation.request === undefined
          ? "No body"
          : `\`${operation.request.mediaType}\` as \`${renderType(operation.request.schema)}\``
      } |
| Success | \`${operation.success.status}\` \`${operation.success.envelope}\`; consumer result \`${renderType(operation.success.data)}\` |
| Errors | ${operation.errors
        .map((error) => `\`${error.status} ${renderType(error.schema)}\``)
        .join(", ")} |
`,
    )
    .join("\n");
  const schemas = contract.schemas
    .map((schema) => `### \`${schema.name}\`

Consumer type:

\`\`\`ts
${schema.type.kind === "object" ? `interface ${schema.name} ${renderType(schema.type)}` : `type ${schema.name} = ${renderType(schema.type)}`}
\`\`\`

Normalized JSON Schema:

\`\`\`json
${JSON.stringify(schemaToJsonSchema(contract, schema.type), null, 2)}
\`\`\`
`)
    .join("\n");
  return `<!-- ${sourceHeader} -->

# Generated operation reference

These HTTP facts and schemas are projected from the normalized operation model. JSON successes use the named \`{ data }\` envelope; errors use the direct \`ErrorResponse\` shape.

${operations}
## Component schemas

${schemas}`;
}

function sdkArguments(operation: OperationModel): string[] {
  return [
    ...operation.pathParameters.map(
      (parameter) => `${parameter.name}: ${renderType(parameter.type)}`,
    ),
    ...(operation.request === undefined
      ? []
      : [
          operation.request.kind === "json"
            ? `input: ${renderType(operation.request.schema)}`
            : "file: FileInput",
        ]),
    "options?: RequestOptions",
  ];
}

function renderSdkReference(contract: ContractModel): string {
  const methods = contract.operations
    .map(
      (operation) => `## \`${operation.sdkMethod}\`

${operation.description}

\`\`\`ts
underwriter.${operation.sdkMethod}(${sdkArguments(operation).join(", ")}): Promise<${renderType(operation.success.data)}>
\`\`\`

- Positional inputs: ${
        operation.pathParameters.length === 0
          ? "none"
          : operation.pathParameters.map((parameter) => `\`${parameter.name}\``).join(", ")
      }.
- Request input: ${
        operation.request === undefined
          ? "none"
          : operation.request.kind === "json"
            ? `required \`${renderType(operation.request.schema)}\` value`
            : "required `FileInput` value (`data`, `filename`, and `contentType`)"
      }.
- Request options: optional \`RequestOptions\` containing only \`signal?: AbortSignal\`.
- Return: unwrapped \`${renderType(operation.success.data)}\`.
`,
    )
    .join("\n");
  return `<!-- ${sourceHeader} -->

# Generated SDK reference

Construct \`Underwriter\` with an explicit \`apiKey\`; \`baseUrl\` and an injected \`fetch\` are optional. The SDK reads no environment variables and owns only authentication, HTTP serialization, decoding, and envelope unwrapping.

For a declared non-success HTTP response, every method throws \`UnderwriterError\` with \`status\` and the parsed \`{ code, message }\` body. Native fetch and abort failures remain unchanged. No method retries, polls, caches, persists, or orchestrates another method.

${methods}`;
}

function renderCliReference(contract: ContractModel): string {
  const commands = contract.operations
    .map(
      (operation) => `## \`${operation.cliCommand}\`

${operation.description}

\`\`\`text
kita-underwriter ${operation.cliCommand}${operation.pathParameters
        .map((parameter) => ` <${parameter.name}>`)
        .join("")}${
        operation.request === undefined
          ? ""
          : operation.request.kind === "json"
            ? " [--input <path>]"
            : " <file-path>"
      }
\`\`\`

- Positional arguments: ${
        [
          ...operation.pathParameters.map((parameter) => `\`${parameter.name}\``),
          ...(operation.request?.kind === "multipart" ? ["`file-path`"] : []),
        ].join(", ") || "none"
      }.
- Structured input: ${
        operation.request?.kind === "json"
          ? `\`${renderType(operation.request.schema)}\` JSON from \`--input <path>\`, or from standard input when \`--input\` is omitted`
          : "none"
      }.
- Output: unwrapped \`${renderType(operation.success.data)}\` as one JSON value on standard output.
`,
    )
    .join("\n");
  return `<!-- ${sourceHeader} -->

# Generated CLI reference

The process requires \`KITA_API_KEY\` and optionally reads \`KITA_API_BASE\`. There is no credential argument. Successful commands write JSON to standard output and exit zero. Failures write a \`{ code, message }\` JSON value to standard error and exit nonzero.

${commands}`;
}

function renderMcpReference(contract: ContractModel): string {
  const tools = contract.operations
    .map(
      (operation) => `## \`${operation.mcpTool}\`

${operation.description}

Input schema:

\`\`\`json
${JSON.stringify(operationInputSchema(contract, operation), null, 2)}
\`\`\`

- Result: unwrapped \`${renderType(operation.success.data)}\` in \`structuredContent\` (also mirrored as JSON text).
${operation.request?.kind === "multipart" ? "- Binary input: `file.base64` is the canonical padded base64 representation; `file.filename` and `file.contentType` are required.\n" : ""}`,
    )
    .join("\n");
  return `<!-- ${sourceHeader} -->

# Generated MCP reference

The server uses local stdio transport only. Its process requires \`KITA_API_KEY\` and optionally reads \`KITA_API_BASE\`; credentials are process configuration and never appear in a tool input schema. Invalid inputs and upstream failures return MCP tool errors. The server does not poll, retry, orchestrate, or manage sessions.

${tools}`;
}

export function generateArtifacts(contract: ContractModel): ReadonlyMap<string, string> {
  return new Map([
    ["packages/sdk/src/generated.ts", renderSdk(contract)],
    ["packages/cli/src/generated.ts", renderCli(contract)],
    ["packages/mcp/src/generated.ts", renderMcp(contract)],
    ["generated/reference/operations.md", renderOperationReference(contract)],
    ["generated/reference/sdk.md", renderSdkReference(contract)],
    ["generated/reference/cli.md", renderCliReference(contract)],
    ["generated/reference/mcp.md", renderMcpReference(contract)],
  ]);
}

function parseYaml(source: string): JsonValue {
  // SAFETY: Bun is the required generator runtime, and this local view only exposes its YAML parser.
  const runtime = globalThis as typeof globalThis & {
    Bun?: { YAML?: { parse(value: string): JsonValue } };
  };
  if (runtime.Bun?.YAML === undefined) {
    throw new Error("Compatibility generation requires Bun's YAML parser");
  }
  return runtime.Bun.YAML.parse(source);
}

async function main(): Promise<void> {
  const root = resolve(import.meta.dirname, "../../..");
  const contractDocument: JsonValue = JSON.parse(
    await readFile(resolve(root, sourceContract), "utf8"),
  );
  const reconstructedDocument = parseYaml(
    await readFile(resolve(root, reconstructedContract), "utf8"),
  );
  const compatibility = analyzeOpenApiCompatibility(reconstructedDocument, reconstructedContract);
  const artifacts = new Map([
    ...generateArtifacts(compileOpenApi(contractDocument)),
    ["generated/reference/reconstructed-compatibility.json", renderCompatibilityJson(compatibility)],
    ["generated/reference/reconstructed-compatibility.md", renderCompatibilityMarkdown(compatibility)],
  ]);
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
