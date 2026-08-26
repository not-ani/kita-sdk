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
    this.baseUrl = (options.baseUrl ?? "http://127.0.0.1:8000").replace(/\\\/+$/, "");
    this.fetchImplementation = options.fetch ?? globalThis.fetch;
  }

${methods}

  private requestJson<TEnvelope>(
    method: "GET" | "POST",
    path: string,
    body: unknown,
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
    const response = await this.fetchImplementation(\`${"${this.baseUrl}"}\${path}\`, {
      method,
      headers: { authorization: \`Bearer ${"${this.apiKey}"}\`, ...headers },
      ...(body === undefined ? {} : { body }),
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
      return client.${operation.sdkMethod}(${arguments_.join(", ")});`;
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
      const pathArguments = operation.pathParameters.map(
        (parameter) => `(input as ${pathInputType})[${JSON.stringify(parameter.name)}]`,
      );
      if (operation.request === undefined) {
        return `    case ${JSON.stringify(operation.mcpTool)}:
      return client.${operation.sdkMethod}(${pathArguments.join(", ")});`;
      }
      if (operation.request.kind === "json") {
        const arguments_ = [
          ...pathArguments,
          `input as ${renderType(operation.request.schema)}`,
        ];
        return `    case ${JSON.stringify(operation.mcpTool)}:
      return client.${operation.sdkMethod}(${arguments_.join(", ")});`;
      }
      const inputType = `{ ${operation.pathParameters
        .map((parameter) => `${parameter.name}: string; `)
        .join("")}file: McpFileInput }`;
      const multipartPathArguments = operation.pathParameters.map(
        (parameter) => `multipartInput.${parameter.name}`,
      );
      return `    case ${JSON.stringify(operation.mcpTool)}: {
      const multipartInput = input as ${inputType};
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
        ...(operation.request === undefined
          ? []
          : [operation.request.kind === "json" ? "input" : "file"]),
      ].join(", ")})\` |
| CLI | \`kita-underwriter ${operation.cliCommand}${operation.pathParameters
        .map((parameter) => ` <${parameter.name}>`)
        .join("")}${
        operation.request === undefined
          ? ""
          : operation.request.kind === "json"
            ? " [--input <path>]"
            : " <file-path>"
      }\` |
| MCP | \`${operation.mcpTool}\` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: ${
        operation.request === undefined ? "none." : `\`${operation.request.mediaType}\`.`
      }
${operation.request?.kind === "multipart" ? "- SDK file value: `{ data: Blob, filename: string, contentType: string }`.\n- MCP file value: `{ filename: string, contentType: string, base64: string }` using canonical padded base64.\n" : ""}- Consumer result: unwrapped \`${renderType(operation.success.data)}\`.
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

function parseYaml(source: string): unknown {
  const runtime = globalThis as typeof globalThis & {
    Bun?: { YAML?: { parse(value: string): unknown } };
  };
  if (runtime.Bun?.YAML === undefined) {
    throw new Error("Compatibility generation requires Bun's YAML parser");
  }
  return runtime.Bun.YAML.parse(source);
}

async function main(): Promise<void> {
  const root = resolve(import.meta.dirname, "../../..");
  const contractDocument: unknown = JSON.parse(await readFile(resolve(root, sourceContract), "utf8"));
  const reconstructedDocument = parseYaml(
    await readFile(resolve(root, reconstructedContract), "utf8"),
  );
  const compatibility = analyzeOpenApiCompatibility(reconstructedDocument);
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
