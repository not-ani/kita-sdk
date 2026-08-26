import {
  childPointer,
  compileSchema,
  generatedOperationNames,
  invalidOperationIdReason,
  isJsonObject,
  isString,
  resolveLocalReference,
  type JsonInput,
  type JsonObject,
  type JsonValue,
  type ResolvedReference,
} from "./subset.js";
import { compilerVersion } from "./version.js";

export type DiagnosticCategory =
  | "unsupported_construct"
  | "invalid_supported_construct"
  | "unresolved_reference"
  | "missing_semantic_operation_identifier"
  | "invalid_success_envelope"
  | "ambiguous_response";

export interface CompatibilityDiagnostic {
  id: string;
  code: string;
  category: DiagnosticCategory;
  reason: string;
  pointer: string;
  operationId?: string;
}

export interface CompatibilityOperation {
  method: string;
  path: string;
  pointer: string;
  operationId?: string;
  compatible: boolean;
  diagnosticIds: readonly string[];
}

export interface CompatibilityReport {
  formatVersion: 1;
  metadata: {
    sourceContract: string;
    compilerVersion: string;
  };
  source: {
    title: string;
    version: string;
    authority: "public-reconstruction-non-authoritative";
  };
  summary: {
    operationCount: number;
    compatibleOperationCount: number;
    rejectedOperationCount: number;
    diagnosticCount: number;
  };
  operations: readonly CompatibilityOperation[];
  diagnostics: readonly CompatibilityDiagnostic[];
}

const operationMethods = new Set([
  "delete",
  "get",
  "head",
  "options",
  "patch",
  "post",
  "put",
  "trace",
]);

function operationSort(left: CompatibilityOperation, right: CompatibilityOperation): number {
  return (
    left.path.localeCompare(right.path) ||
    left.method.localeCompare(right.method) ||
    (left.operationId ?? "").localeCompare(right.operationId ?? "")
  );
}

function diagnosticSort(
  left: CompatibilityDiagnostic,
  right: CompatibilityDiagnostic,
): number {
  return (
    left.pointer.localeCompare(right.pointer) ||
    left.code.localeCompare(right.code) ||
    (left.operationId ?? "").localeCompare(right.operationId ?? "") ||
    left.reason.localeCompare(right.reason)
  );
}

class OperationDiagnostics {
  readonly diagnostics = new Map<string, CompatibilityDiagnostic>();

  constructor(
    private readonly document: JsonObject,
    private readonly operationId: string | undefined,
  ) {}

  add(
    code: string,
    category: DiagnosticCategory,
    pointer: string,
    reason: string,
  ): void {
    const id = `${code}:${this.operationId ?? "<missing>"}:${pointer || "/"}`;
    const diagnostic: CompatibilityDiagnostic = {
      id,
      code,
      category,
      reason,
      pointer: pointer || "/",
    };
    if (this.operationId !== undefined) diagnostic.operationId = this.operationId;
    this.diagnostics.set(id, diagnostic);
  }

  object(value: JsonInput, pointer: string, label: string): JsonObject | undefined {
    if (!isJsonObject(value)) {
      this.add("INVALID_CONTRACT_OBJECT", "invalid_supported_construct", pointer, `${label} must be an object.`);
      return undefined;
    }
    return value;
  }

  localReference(
    value: JsonInput,
    pointer: string,
    expectedRoot: "schemas" | "responses",
    stack: readonly string[] = [],
  ): ResolvedReference | undefined {
    return resolveLocalReference(
      this.document,
      value,
      pointer,
      expectedRoot,
      (issue) => this.add(issue.code, issue.category, issue.pointer, `${issue.reason}.`),
      stack,
    );
  }

  validateSchema(value: JsonInput, pointer: string, stack: readonly string[] = []): boolean {
    return compileSchema(
      this.document,
      value,
      pointer,
      (issue) => this.add(issue.code, issue.category, issue.pointer, `${issue.reason}.`),
      stack,
    ) !== undefined;
  }

  resolveResponse(value: JsonInput, pointer: string): { value: JsonObject; pointer: string } | undefined {
    const response = this.object(value, pointer, "Response");
    if (response === undefined) return undefined;
    if (!("$ref" in response)) return { value: response, pointer };
    if (Object.keys(response).length !== 1) {
      this.add("UNSUPPORTED_RESPONSE_REFERENCE", "unsupported_construct", pointer, "Response reference siblings are outside the supported subset.");
      return undefined;
    }
    const resolved = this.localReference(response.$ref, childPointer(pointer, "$ref"), "responses");
    const resolvedResponse = resolved === undefined ? undefined : this.object(resolved.value, resolved.pointer, "Referenced response");
    return resolvedResponse === undefined ? undefined : { value: resolvedResponse, pointer: resolved!.pointer };
  }

  responseSchema(response: JsonObject, pointer: string): { value: JsonInput; pointer: string } | undefined {
    const allowedResponseKeys = new Set(["content", "description"]);
    const unsupportedResponseKey = Object.keys(response).find((key) => !allowedResponseKeys.has(key));
    if (unsupportedResponseKey !== undefined) {
      this.add("UNSUPPORTED_RESPONSE_KEYWORD", "unsupported_construct", childPointer(pointer, unsupportedResponseKey), `Response keyword ${unsupportedResponseKey} is outside the supported subset.`);
      return undefined;
    }
    const contentPointer = childPointer(pointer, "content");
    const content = this.object(response.content, contentPointer, "Response content");
    if (content === undefined) return undefined;
    if (Object.keys(content).length !== 1 || !("application/json" in content)) {
      this.add("UNSUPPORTED_RESPONSE_MEDIA_TYPE", "unsupported_construct", contentPointer, "Responses must contain exactly application/json.");
      return undefined;
    }
    const mediaPointer = childPointer(contentPointer, "application/json");
    const media = this.object(content["application/json"], mediaPointer, "JSON response media type");
    if (media === undefined) return undefined;
    const unsupportedMediaKey = Object.keys(media).find((key) => key !== "schema");
    if (unsupportedMediaKey !== undefined) {
      this.add("UNSUPPORTED_MEDIA_TYPE_KEYWORD", "unsupported_construct", childPointer(mediaPointer, unsupportedMediaKey), `Media type keyword ${unsupportedMediaKey} is outside the supported subset.`);
      return undefined;
    }
    return { value: media.schema, pointer: childPointer(mediaPointer, "schema") };
  }

  validateSuccess(responseValue: JsonInput, responsePointer: string): void {
    const resolvedResponse = this.resolveResponse(responseValue, responsePointer);
    if (resolvedResponse === undefined) return;
    const schemaEntry = this.responseSchema(resolvedResponse.value, resolvedResponse.pointer);
    if (schemaEntry === undefined) return;
    const schema = this.object(schemaEntry.value, schemaEntry.pointer, "Success response schema");
    if (schema === undefined) return;
    if (Object.keys(schema).length !== 1 || !("$ref" in schema)) {
      this.add("INVALID_SUCCESS_ENVELOPE", "invalid_success_envelope", schemaEntry.pointer, "Success schemas must reference a component envelope.");
      return;
    }
    const envelope = this.localReference(schema.$ref, childPointer(schemaEntry.pointer, "$ref"), "schemas");
    if (envelope === undefined) return;
    const envelopeType = compileSchema(
      this.document,
      envelope.value,
      envelope.pointer,
      (issue) => this.add(issue.code, issue.category, issue.pointer, `${issue.reason}.`),
      envelope.stack,
    );
    if (envelopeType === undefined) return;
    if (envelopeType.kind !== "object") {
      this.add("INVALID_SUCCESS_ENVELOPE", "invalid_success_envelope", childPointer(envelope.pointer, "type"), "Success envelopes must be objects.");
      return;
    }
    const data = envelopeType.properties.find((property) => property.name === "data");
    if (envelopeType.properties.length !== 1 || data === undefined) {
      this.add("INVALID_SUCCESS_ENVELOPE", "invalid_success_envelope", childPointer(envelope.pointer, "properties"), "Success envelopes must contain exactly one data property.");
    }
    if (data?.required !== true) {
      this.add("INVALID_SUCCESS_ENVELOPE", "invalid_success_envelope", childPointer(envelope.pointer, "required"), "Success envelopes must require data and no other property.");
    }
  }

  validateError(responseValue: JsonInput, responsePointer: string): void {
    const resolvedResponse = this.resolveResponse(responseValue, responsePointer);
    if (resolvedResponse === undefined) return;
    const schemaEntry = this.responseSchema(resolvedResponse.value, resolvedResponse.pointer);
    if (schemaEntry === undefined) return;
    const schema = this.object(schemaEntry.value, schemaEntry.pointer, "Error response schema");
    if (schema === undefined) return;
    if (Object.keys(schema).length !== 1 || !("$ref" in schema)) {
      this.add("INVALID_ERROR_RESPONSE", "invalid_supported_construct", schemaEntry.pointer, "Error response schemas must reference the shared closed error component.");
      return;
    }
    const resolvedSchema = "$ref" in schema
      ? this.localReference(schema.$ref, childPointer(schemaEntry.pointer, "$ref"), "schemas")
      : { value: schema, pointer: schemaEntry.pointer, reference: "", stack: [] };
    if (resolvedSchema === undefined) return;
    const errorType = compileSchema(
      this.document,
      resolvedSchema.value,
      resolvedSchema.pointer,
      (issue) => this.add(issue.code, issue.category, issue.pointer, `${issue.reason}.`),
      resolvedSchema.stack,
    );
    if (errorType === undefined) return;
    const exactProperties =
      errorType.kind === "object" &&
      errorType.properties.length === 2 &&
      errorType.properties.every(
        (property) =>
          property.required &&
          property.type.kind === "string" &&
          (property.name === "code" || property.name === "message"),
      );
    if (!exactProperties) {
      this.add("INVALID_ERROR_RESPONSE", "invalid_supported_construct", resolvedSchema.pointer, "Error responses must be closed objects with required string code and message properties.");
    }
  }
}

interface OperationValidation {
  operation: CompatibilityOperation;
  diagnostics: CompatibilityDiagnostic[];
}

function validateOperation(
  document: JsonObject,
  path: string,
  method: string,
  operationValue: JsonInput,
  operationIdCounts: ReadonlyMap<string, number>,
  cliCommandOwners: ReadonlyMap<string, ReadonlySet<string>>,
  mcpToolOwners: ReadonlyMap<string, ReadonlySet<string>>,
): OperationValidation {
  const pointer = childPointer(childPointer("/paths", path), method);
  const operationObject = isJsonObject(operationValue) ? operationValue : undefined;
  const operationId = operationObject !== undefined && isString(operationObject.operationId) && operationObject.operationId.length > 0
    ? operationObject.operationId
    : undefined;
  const collector = new OperationDiagnostics(document, operationId);
  if (operationObject === undefined) {
    collector.add("INVALID_OPERATION", "invalid_supported_construct", pointer, "Operation must be an object.");
  } else {
    if (method !== "get" && method !== "post") {
      collector.add("UNSUPPORTED_HTTP_METHOD", "unsupported_construct", pointer, "Only GET and POST operations are supported.");
    }
    if (operationId === undefined) {
      collector.add("MISSING_OPERATION_ID", "missing_semantic_operation_identifier", childPointer(pointer, "operationId"), "A unique semantic operationId is required.");
    } else {
      const invalidOperationId = invalidOperationIdReason(operationId);
      if (invalidOperationId !== undefined) {
        collector.add("INVALID_OPERATION_ID", "missing_semantic_operation_identifier", childPointer(pointer, "operationId"), `${invalidOperationId}.`);
      }
      if ((operationIdCounts.get(operationId) ?? 0) > 1) {
        collector.add("DUPLICATE_OPERATION_ID", "missing_semantic_operation_identifier", childPointer(pointer, "operationId"), "operationId must be unique across the contract.");
      }
      const generatedNames = generatedOperationNames(operationId);
      const collisions = [
        ...((cliCommandOwners.get(generatedNames.cliCommand)?.size ?? 0) > 1
          ? [`CLI command ${generatedNames.cliCommand}`]
          : []),
        ...((mcpToolOwners.get(generatedNames.mcpTool)?.size ?? 0) > 1
          ? [`MCP tool ${generatedNames.mcpTool}`]
          : []),
      ];
      if (collisions.length > 0) {
        collector.add(
          "DUPLICATE_GENERATED_OPERATION_NAME",
          "missing_semantic_operation_identifier",
          childPointer(pointer, "operationId"),
          `Distinct operation identifiers collide on generated ${collisions.join(" and ")}.`,
        );
      }
    }
    if (!isString(operationObject.description) || operationObject.description.length === 0) {
      collector.add("MISSING_OPERATION_DESCRIPTION", "invalid_supported_construct", childPointer(pointer, "description"), "A non-empty operation description is required.");
    }
    if (!Array.isArray(operationObject.tags) || operationObject.tags.length === 0 || !operationObject.tags.every(isString)) {
      collector.add("MISSING_OPERATION_TAG", "invalid_supported_construct", childPointer(pointer, "tags"), "At least one string tag is required.");
    }
    const allowedOperationKeys = new Set(["description", "operationId", "parameters", "requestBody", "responses", "security", "summary", "tags"]);
    for (const key of Object.keys(operationObject).filter((key) => !allowedOperationKeys.has(key)).sort()) {
      collector.add("UNSUPPORTED_OPERATION_KEYWORD", "unsupported_construct", childPointer(pointer, key), `Operation keyword ${key} is outside the supported subset.`);
    }

    const securityPointer = childPointer(pointer, "security");
    const security = operationObject.security;
    if (
      !Array.isArray(security) ||
      security.length !== 1 ||
      !isJsonObject(security[0]) ||
      Object.keys(security[0]).length !== 1 ||
      !Array.isArray(security[0].KitaBearer) ||
      security[0].KitaBearer.length !== 0
    ) {
      collector.add("AMBIGUOUS_AUTHENTICATION", "invalid_supported_construct", securityPointer, "Operations must declare exactly one KitaBearer alternative.");
    }
    const components = isJsonObject(document.components) ? document.components : undefined;
    const securitySchemes = components !== undefined && isJsonObject(components.securitySchemes)
      ? components.securitySchemes
      : undefined;
    const bearer = securitySchemes !== undefined && isJsonObject(securitySchemes.KitaBearer)
      ? securitySchemes.KitaBearer
      : undefined;
    if (bearer?.type !== "http" || bearer.scheme !== "bearer") {
      collector.add("UNSUPPORTED_SECURITY_SCHEME", "unsupported_construct", "/components/securitySchemes/KitaBearer", "KitaBearer must be an HTTP bearer security scheme.");
    }
    if (!isString(document.openapi) || !document.openapi.startsWith("3.1.")) {
      collector.add("UNSUPPORTED_OPENAPI_VERSION", "unsupported_construct", "/openapi", "Only OpenAPI 3.1 documents are supported.");
    }

    const templateNames = [...path.matchAll(/\{([^}]+)\}/g)].flatMap((match) =>
      match[1] === undefined ? [] : [match[1]],
    );
    const parameterValues = operationObject.parameters ?? [];
    const declaredPathNames: string[] = [];
    if (!Array.isArray(parameterValues)) {
      collector.add("INVALID_PARAMETERS", "invalid_supported_construct", childPointer(pointer, "parameters"), "Operation parameters must be an array.");
    } else {
      parameterValues.forEach((parameterValue, index) => {
        const parameterPointer = childPointer(childPointer(pointer, "parameters"), index);
        const parameter = collector.object(parameterValue, parameterPointer, "Parameter");
        if (parameter === undefined) return;
        if (parameter.in !== "path") {
          collector.add("UNSUPPORTED_PARAMETER_LOCATION", "unsupported_construct", childPointer(parameterPointer, "in"), "Only path parameters are supported.");
          return;
        }
        const name = isString(parameter.name) ? parameter.name : undefined;
        if (name === undefined) {
          collector.add("INVALID_PATH_PARAMETER", "invalid_supported_construct", childPointer(parameterPointer, "name"), "Path parameter name must be a string.");
          return;
        }
        declaredPathNames.push(name);
        if (parameter.required !== true) {
          collector.add("OPTIONAL_PATH_PARAMETER", "invalid_supported_construct", childPointer(parameterPointer, "required"), "Path parameters must be required.");
        }
        if (!templateNames.includes(name)) {
          collector.add("EXTRA_PATH_PARAMETER", "invalid_supported_construct", parameterPointer, `${name} is not present in the path template.`);
        }
        const schemaPointer = childPointer(parameterPointer, "schema");
        if (!isJsonObject(parameter.schema) || parameter.schema.type !== "string") {
          collector.add("UNSUPPORTED_PATH_PARAMETER_SCHEMA", "unsupported_construct", schemaPointer, "Only string path parameters are supported.");
        } else {
          collector.validateSchema(parameter.schema, schemaPointer);
        }
      });
    }
    const duplicatePathName = declaredPathNames.find((name, index) => declaredPathNames.indexOf(name) !== index);
    if (duplicatePathName !== undefined) {
      collector.add("DUPLICATE_PATH_PARAMETER", "invalid_supported_construct", childPointer(pointer, "parameters"), `Path parameter ${duplicatePathName} is declared more than once.`);
    }
    const missingPathName = templateNames.find((name) => !declaredPathNames.includes(name));
    if (missingPathName !== undefined) {
      collector.add("MISSING_PATH_PARAMETER", "invalid_supported_construct", childPointer(pointer, "parameters"), `Path template parameter ${missingPathName} is not declared.`);
    }

    if (operationObject.requestBody !== undefined) {
      const bodyPointer = childPointer(pointer, "requestBody");
      const body = collector.object(operationObject.requestBody, bodyPointer, "Request body");
      if (body !== undefined) {
        if (body.required !== true) {
          collector.add("OPTIONAL_REQUEST_BODY", "invalid_supported_construct", childPointer(bodyPointer, "required"), "Request bodies must be required.");
        }
        const contentPointer = childPointer(bodyPointer, "content");
        const content = collector.object(body.content, contentPointer, "Request content");
        if (content !== undefined) {
          const mediaTypes = Object.keys(content);
          if (mediaTypes.length !== 1 || (mediaTypes[0] !== "application/json" && mediaTypes[0] !== "multipart/form-data")) {
            collector.add("UNSUPPORTED_REQUEST_MEDIA_TYPE", "unsupported_construct", contentPointer, "Request bodies must contain exactly application/json or multipart/form-data.");
          } else {
            const mediaType = mediaTypes[0]!;
            const mediaPointer = childPointer(contentPointer, mediaType);
            const media = collector.object(content[mediaType], mediaPointer, "Request media type");
            const schemaPointer = childPointer(mediaPointer, "schema");
            if (media !== undefined) {
              if (mediaType === "application/json") {
                if (!isJsonObject(media.schema) || Object.keys(media.schema).length !== 1 || !("$ref" in media.schema)) {
                  collector.add("INVALID_REQUEST_SCHEMA_REFERENCE", "invalid_supported_construct", schemaPointer, "JSON request schemas must reference a component schema.");
                } else {
                  collector.validateSchema(media.schema, schemaPointer);
                }
              } else {
                let multipartValue = media.schema;
                let multipartPointer = schemaPointer;
                if (isJsonObject(media.schema) && "$ref" in media.schema) {
                  const schemaValid = collector.validateSchema(media.schema, schemaPointer);
                  const resolved = collector.localReference(media.schema.$ref, childPointer(schemaPointer, "$ref"), "schemas");
                  if (resolved !== undefined) {
                    multipartValue = resolved.value;
                    multipartPointer = resolved.pointer;
                  }
                  if (!schemaValid) multipartValue = undefined;
                } else {
                  collector.add("INVALID_REQUEST_SCHEMA_REFERENCE", "invalid_supported_construct", schemaPointer, "Multipart request schemas must reference a component schema.");
                }
                if (isJsonObject(multipartValue)) {
                  const properties = isJsonObject(multipartValue.properties) ? multipartValue.properties : undefined;
                  const file = properties?.file;
                  if (
                    multipartValue.type !== "object" ||
                    multipartValue.additionalProperties !== false ||
                    Object.keys(properties ?? {}).length !== 1 ||
                    !Array.isArray(multipartValue.required) ||
                    multipartValue.required.length !== 1 ||
                    multipartValue.required[0] !== "file" ||
                    !isJsonObject(file) ||
                    file.type !== "string" ||
                    file.format !== "binary"
                  ) {
                    collector.add("INVALID_MULTIPART_REQUEST", "invalid_supported_construct", multipartPointer, "Multipart requests must be closed objects with exactly one required binary file field.");
                  }
                }
              }
            }
          }
        }
      }
    }

    const responsesPointer = childPointer(pointer, "responses");
    const responses = collector.object(operationObject.responses, responsesPointer, "Responses");
    if (responses !== undefined) {
      const successCodes = Object.keys(responses).filter((code) => /^2\d\d$/.test(code)).sort();
      if (successCodes.length !== 1) {
        collector.add("AMBIGUOUS_SUCCESS_RESPONSE", "ambiguous_response", responsesPointer, "Exactly one explicit 2xx response is required.");
      } else {
        const successCode = successCodes[0]!;
        collector.validateSuccess(responses[successCode], childPointer(responsesPointer, successCode));
      }
      const errorCodes = Object.keys(responses).filter((code) => /^[45]\d\d$/.test(code)).sort();
      if (errorCodes.length === 0) {
        collector.add("MISSING_ERROR_RESPONSE", "invalid_supported_construct", responsesPointer, "At least one explicit JSON error response is required.");
      }
      for (const code of errorCodes) {
        collector.validateError(responses[code], childPointer(responsesPointer, code));
      }
      for (const code of Object.keys(responses).filter((code) => !/^[245]\d\d$/.test(code)).sort()) {
        collector.add("UNSUPPORTED_RESPONSE_STATUS", "unsupported_construct", childPointer(responsesPointer, code), `Response status ${code} is outside the supported subset.`);
      }
    }
  }

  const diagnostics = [...collector.diagnostics.values()].sort(diagnosticSort);
  const operation: CompatibilityOperation = {
    method: method.toUpperCase(),
    path,
    pointer,
    operationId,
    compatible: diagnostics.length === 0,
    diagnosticIds: diagnostics.map((diagnostic) => diagnostic.id),
  };
  return {
    operation,
    diagnostics,
  };
}

export function analyzeOpenApiCompatibility(
  value: JsonValue,
  sourceContract = "in-memory OpenAPI document",
): CompatibilityReport {
  const document = isJsonObject(value) ? value : {};
  const info = isJsonObject(document.info) ? document.info : {};
  const paths = isJsonObject(document.paths) ? document.paths : {};
  const operationIdCounts = new Map<string, number>();
  const cliCommandOwners = new Map<string, Set<string>>();
  const mcpToolOwners = new Map<string, Set<string>>();
  for (const path of Object.keys(paths)) {
    const pathItem = isJsonObject(paths[path]) ? paths[path] : {};
    for (const method of Object.keys(pathItem).filter((key) => operationMethods.has(key))) {
      const operation = isJsonObject(pathItem[method]) ? pathItem[method] : {};
      if (isString(operation.operationId) && operation.operationId.length > 0) {
        operationIdCounts.set(operation.operationId, (operationIdCounts.get(operation.operationId) ?? 0) + 1);
        const names = generatedOperationNames(operation.operationId);
        const cliOwners = cliCommandOwners.get(names.cliCommand) ?? new Set<string>();
        cliOwners.add(operation.operationId);
        cliCommandOwners.set(names.cliCommand, cliOwners);
        const mcpOwners = mcpToolOwners.get(names.mcpTool) ?? new Set<string>();
        mcpOwners.add(operation.operationId);
        mcpToolOwners.set(names.mcpTool, mcpOwners);
      }
    }
  }

  const results = Object.keys(paths).flatMap((path) => {
    const pathItem = isJsonObject(paths[path]) ? paths[path] : {};
    return Object.keys(pathItem)
      .filter((key) => operationMethods.has(key))
      .map((method) =>
        validateOperation(
          document,
          path,
          method,
          pathItem[method],
          operationIdCounts,
          cliCommandOwners,
          mcpToolOwners,
        ),
      );
  });
  const operations = results.map((result) => result.operation).sort(operationSort);
  const diagnostics = results.flatMap((result) => result.diagnostics).sort(diagnosticSort);
  const compatibleOperationCount = operations.filter((operation) => operation.compatible).length;
  return {
    formatVersion: 1,
    metadata: {
      sourceContract,
      compilerVersion,
    },
    source: {
      title: isString(info.title) ? info.title : "Untitled OpenAPI contract",
      version: isString(info.version) ? info.version : "unversioned",
      authority: "public-reconstruction-non-authoritative",
    },
    summary: {
      operationCount: operations.length,
      compatibleOperationCount,
      rejectedOperationCount: operations.length - compatibleOperationCount,
      diagnosticCount: diagnostics.length,
    },
    operations,
    diagnostics,
  };
}

export function renderCompatibilityJson(report: CompatibilityReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

function escapeMarkdown(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll("\n", " ");
}

export function renderCompatibilityMarkdown(report: CompatibilityReport): string {
  const codeCounts = new Map<string, number>();
  const categoryCounts = new Map<DiagnosticCategory, number>();
  for (const diagnostic of report.diagnostics) {
    codeCounts.set(diagnostic.code, (codeCounts.get(diagnostic.code) ?? 0) + 1);
    categoryCounts.set(diagnostic.category, (categoryCounts.get(diagnostic.category) ?? 0) + 1);
  }
  const categoryRows = [...categoryCounts].sort(([left], [right]) => left.localeCompare(right)).map(
    ([category, count]) => `| \`${category}\` | ${count} |`,
  );
  const codeRows = [...codeCounts].sort(([left], [right]) => left.localeCompare(right)).map(
    ([code, count]) => `| \`${code}\` | ${count} |`,
  );
  const operationRows = report.operations.map((operation) => {
    const codes = [...new Set(operation.diagnosticIds.map((id) => id.slice(0, id.indexOf(":"))))]
      .map((code) => `\`${code}\``)
      .join(", ");
    return `| \`${operation.method}\` | \`${escapeMarkdown(operation.path)}\` | ${operation.operationId === undefined ? "—" : `\`${operation.operationId}\``} | ${operation.compatible ? "compatible" : "rejected"} | ${codes || "—"} |`;
  });
  const diagnosticRows = report.diagnostics.map(
    (diagnostic) => `| \`${escapeMarkdown(diagnostic.id)}\` | \`${diagnostic.category}\` | ${diagnostic.operationId === undefined ? "—" : `\`${diagnostic.operationId}\``} | \`${escapeMarkdown(diagnostic.pointer)}\` | ${escapeMarkdown(diagnostic.reason)} |`,
  );
  return `<!-- Generated from ${report.metadata.sourceContract} by @kita-lab/compiler v${report.metadata.compilerVersion}. Do not edit. -->

# Reconstructed contract compatibility

> **Public reconstruction — non-authoritative.** This report evaluates an unofficial contract reconstructed from public evidence. It is not a Kita specification and it must not be used to infer missing relationships or private behavior.

The strict lab compiler accepted **${report.summary.compatibleOperationCount} of ${report.summary.operationCount}** operations and rejected **${report.summary.rejectedOperationCount}**. Rejected operations produce no generated TypeScript. The JSON and Markdown reports are deterministic projections of the same ${report.summary.diagnosticCount} diagnostics.

## Diagnostic categories

| Category | Count |
| --- | ---: |
${categoryRows.join("\n")}

## Diagnostic codes

| Code | Count |
| --- | ---: |
${codeRows.join("\n")}

## Operations

| Method | Path | operationId | Result | Codes |
| --- | --- | --- | --- | --- |
${operationRows.join("\n")}

## Diagnostics

| Stable ID | Category | operationId | JSON pointer | Reason |
| --- | --- | --- | --- | --- |
${diagnosticRows.join("\n")}
`;
}
