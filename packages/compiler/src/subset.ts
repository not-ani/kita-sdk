export type JsonValue = boolean | null | number | string | JsonObject | readonly JsonValue[];
export type JsonInput = JsonValue | undefined;

export interface JsonObject {
  [key: string]: JsonValue;
}

export type TypeModel =
  | { kind: "reference"; name: string }
  | { kind: "binary" }
  | { kind: "nullable"; type: TypeModel }
  | {
      kind: "string";
      enum?: readonly string[];
      format?: string;
      minLength?: number;
    }
  | { kind: "number" }
  | { kind: "integer" }
  | { kind: "boolean" }
  | { kind: "array"; items: TypeModel }
  | {
      kind: "object";
      properties: readonly PropertyModel[];
      additionalProperties: false;
    };

export interface PropertyModel {
  name: string;
  required: boolean;
  type: TypeModel;
}

export type SchemaDiagnosticCategory =
  | "unsupported_construct"
  | "invalid_supported_construct"
  | "unresolved_reference";

export interface SchemaIssue {
  code: string;
  category: SchemaDiagnosticCategory;
  pointer: string;
  reason: string;
}

type ReportIssue = (issue: SchemaIssue) => void;

export interface ResolvedReference {
  value: JsonValue;
  pointer: string;
  reference: string;
  stack: readonly string[];
}

export function isJsonObject(value: JsonInput): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isString(value: JsonInput): value is string {
  return typeof value === "string";
}

export function escapePointerSegment(value: string): string {
  return value.replaceAll("~", "~0").replaceAll("/", "~1");
}

export function childPointer(pointer: string, segment: string | number): string {
  return `${pointer}/${escapePointerSegment(String(segment))}`;
}

function report(
  reportIssue: ReportIssue,
  code: string,
  category: SchemaDiagnosticCategory,
  pointer: string,
  reason: string,
): undefined {
  reportIssue({ code, category, pointer, reason });
  return undefined;
}

export function resolveLocalReference(
  document: JsonObject,
  value: JsonInput,
  pointer: string,
  expectedRoot: "schemas" | "responses",
  reportIssue: ReportIssue,
  stack: readonly string[] = [],
): ResolvedReference | undefined {
  if (!isString(value) || !value.startsWith("#/")) {
    return report(
      reportIssue,
      "UNSUPPORTED_REFERENCE",
      "unsupported_construct",
      pointer,
      "Only local JSON Pointer references are supported",
    );
  }
  const expectedPrefix = `#/components/${expectedRoot}/`;
  const remainder = value.slice(expectedPrefix.length);
  if (!value.startsWith(expectedPrefix) || remainder.length === 0 || remainder.includes("/")) {
    return report(
      reportIssue,
      expectedRoot === "schemas" ? "INVALID_SCHEMA_REFERENCE" : "INVALID_RESPONSE_REFERENCE",
      "invalid_supported_construct",
      pointer,
      `Expected a local component ${expectedRoot === "schemas" ? "schema" : "response"} reference`,
    );
  }
  if (stack.includes(value)) {
    return report(
      reportIssue,
      "CYCLIC_REFERENCE",
      "unresolved_reference",
      pointer,
      `Reference cycle reaches ${value}`,
    );
  }

  let current: JsonValue = document;
  let targetPointer = "";
  for (const encoded of value.slice(2).split("/")) {
    const segment = encoded.replaceAll("~1", "/").replaceAll("~0", "~");
    targetPointer = childPointer(targetPointer, segment);
    if (!isJsonObject(current) || !(segment in current)) {
      return report(
        reportIssue,
        "UNRESOLVED_REFERENCE",
        "unresolved_reference",
        pointer,
        `Cannot resolve ${value}`,
      );
    }
    current = current[segment]!;
  }
  return {
    value: current,
    pointer: targetPointer,
    reference: value,
    stack: [...stack, value],
  };
}

function knownKeys(
  schema: JsonObject,
  allowed: readonly string[],
  pointer: string,
  reportIssue: ReportIssue,
): boolean {
  const allowedKeys = new Set(allowed);
  const unsupported = Object.keys(schema).find((key) => !allowedKeys.has(key));
  if (unsupported === undefined) return true;
  report(
    reportIssue,
    "UNSUPPORTED_SCHEMA_KEYWORD",
    "unsupported_construct",
    childPointer(pointer, unsupported),
    `Schema keyword ${unsupported} is outside the supported subset`,
  );
  return false;
}

function objectSchema(
  value: JsonInput,
  pointer: string,
  reportIssue: ReportIssue,
): JsonObject | undefined {
  return isJsonObject(value)
    ? value
    : report(
        reportIssue,
        "INVALID_CONTRACT",
        "invalid_supported_construct",
        pointer,
        "Expected an object",
      );
}

export function compileSchema(
  document: JsonObject,
  value: JsonInput,
  pointer: string,
  reportIssue: ReportIssue,
  stack: readonly string[] = [],
): TypeModel | undefined {
  const schema = objectSchema(value, pointer, reportIssue);
  if (schema === undefined) return undefined;

  if ("$ref" in schema) {
    if (!knownKeys(schema, ["$ref"], pointer, reportIssue)) return undefined;
    const reference = resolveLocalReference(
      document,
      schema.$ref,
      childPointer(pointer, "$ref"),
      "schemas",
      reportIssue,
      stack,
    );
    if (reference === undefined) return undefined;
    if (
      compileSchema(
        document,
        reference.value,
        reference.pointer,
        reportIssue,
        reference.stack,
      ) === undefined
    ) {
      return undefined;
    }
    const encodedName = reference.reference.slice("#/components/schemas/".length);
    return {
      kind: "reference",
      name: encodedName.replaceAll("~1", "/").replaceAll("~0", "~"),
    };
  }

  if ("oneOf" in schema || "allOf" in schema || "not" in schema) {
    const keyword = "oneOf" in schema ? "oneOf" : "allOf" in schema ? "allOf" : "not";
    return report(
      reportIssue,
      "UNSUPPORTED_SCHEMA_COMPOSITION",
      "unsupported_construct",
      childPointer(pointer, keyword),
      `${keyword} is outside the supported schema subset`,
    );
  }

  if ("anyOf" in schema) {
    if (!knownKeys(schema, ["anyOf", "title", "description"], pointer, reportIssue)) {
      return undefined;
    }
    if (!Array.isArray(schema.anyOf) || schema.anyOf.length !== 2) {
      return report(
        reportIssue,
        "UNSUPPORTED_SCHEMA_UNION",
        "unsupported_construct",
        childPointer(pointer, "anyOf"),
        "Only one value schema plus null is supported",
      );
    }
    const nullIndexes = schema.anyOf.flatMap((candidate, index) =>
      isJsonObject(candidate) && Object.keys(candidate).length === 1 && candidate.type === "null"
        ? [index]
        : [],
    );
    if (nullIndexes.length !== 1) {
      return report(
        reportIssue,
        "UNSUPPORTED_SCHEMA_UNION",
        "unsupported_construct",
        childPointer(pointer, "anyOf"),
        "Only one value schema plus null is supported",
      );
    }
    const valueIndex = nullIndexes[0] === 0 ? 1 : 0;
    const compiled = compileSchema(
      document,
      schema.anyOf[valueIndex],
      childPointer(childPointer(pointer, "anyOf"), valueIndex),
      reportIssue,
      stack,
    );
    if (compiled === undefined) return undefined;
    if (compiled.kind === "nullable") {
      return report(
        reportIssue,
        "UNSUPPORTED_SCHEMA_UNION",
        "unsupported_construct",
        childPointer(pointer, "anyOf"),
        "Nested nullable schemas are not supported",
      );
    }
    return { kind: "nullable", type: compiled };
  }

  if (Array.isArray(schema.type)) {
    return report(
      reportIssue,
      "UNSUPPORTED_SCHEMA_UNION",
      "unsupported_construct",
      childPointer(pointer, "type"),
      "Array-valued types are outside the supported subset; nullable values use anyOf",
    );
  }
  if (!isString(schema.type) || schema.type.length === 0) {
    return report(
      reportIssue,
      "INVALID_SCHEMA_TYPE",
      "invalid_supported_construct",
      childPointer(pointer, "type"),
      "Schema type must be a supported string value",
    );
  }

  if (schema.type === "string") {
    if (
      !knownKeys(
        schema,
        ["type", "title", "description", "enum", "format", "minLength"],
        pointer,
        reportIssue,
      )
    ) {
      return undefined;
    }
    if (schema.format === "binary") {
      if (schema.enum !== undefined || schema.minLength !== undefined) {
        return report(
          reportIssue,
          "INVALID_BINARY_SCHEMA",
          "invalid_supported_construct",
          pointer,
          "Binary strings cannot declare enum or minLength",
        );
      }
      return { kind: "binary" };
    }
    if (
      schema.enum !== undefined &&
      (!Array.isArray(schema.enum) || !schema.enum.every(isString))
    ) {
      return report(
        reportIssue,
        "INVALID_ENUM",
        "invalid_supported_construct",
        childPointer(pointer, "enum"),
        "Expected string values",
      );
    }
    if (schema.format !== undefined && (!isString(schema.format) || schema.format.length === 0)) {
      return report(
        reportIssue,
        "INVALID_SCHEMA",
        "invalid_supported_construct",
        childPointer(pointer, "format"),
        "Expected a non-empty string",
      );
    }
    if (
      schema.minLength !== undefined &&
      (!Number.isInteger(schema.minLength) || Number(schema.minLength) < 0)
    ) {
      return report(
        reportIssue,
        "INVALID_SCHEMA",
        "invalid_supported_construct",
        childPointer(pointer, "minLength"),
        "Expected a non-negative integer",
      );
    }
    const stringType: Extract<TypeModel, { kind: "string" }> = {
      kind: "string",
    };
    if (Array.isArray(schema.enum)) stringType.enum = [...schema.enum].sort();
    if (isString(schema.format)) stringType.format = schema.format;
    if (schema.minLength !== undefined) stringType.minLength = Number(schema.minLength);
    return stringType;
  }

  if (schema.type === "number" || schema.type === "integer" || schema.type === "boolean") {
    if (!knownKeys(schema, ["type", "title", "description"], pointer, reportIssue)) {
      return undefined;
    }
    return { kind: schema.type };
  }

  if (schema.type === "array") {
    if (!knownKeys(schema, ["type", "title", "description", "items"], pointer, reportIssue)) {
      return undefined;
    }
    const items = compileSchema(document, schema.items, childPointer(pointer, "items"), reportIssue, stack);
    return items === undefined ? undefined : { kind: "array", items };
  }

  if (schema.type !== "object") {
    return report(
      reportIssue,
      "UNSUPPORTED_SCHEMA",
      "unsupported_construct",
      childPointer(pointer, "type"),
      `Unsupported type ${schema.type}`,
    );
  }
  if (
    !knownKeys(
      schema,
      ["type", "title", "description", "properties", "required", "additionalProperties"],
      pointer,
      reportIssue,
    )
  ) {
    return undefined;
  }

  let valid = true;
  if (schema.additionalProperties !== false) {
    report(
      reportIssue,
      "OPEN_OBJECT_SCHEMA",
      "unsupported_construct",
      childPointer(pointer, "additionalProperties"),
      "Generated objects must set additionalProperties to false",
    );
    valid = false;
  }
  const properties = objectSchema(schema.properties, childPointer(pointer, "properties"), reportIssue);
  if (properties === undefined) return undefined;
  if (!Array.isArray(schema.required) || !schema.required.every(isString)) {
    report(
      reportIssue,
      "INVALID_SCHEMA",
      "invalid_supported_construct",
      childPointer(pointer, "required"),
      "Expected string names",
    );
    valid = false;
  }
  const requiredNames = new Set(
    Array.isArray(schema.required)
      ? schema.required.filter(isString)
      : [],
  );
  const undeclared = [...requiredNames].find((name) => !(name in properties));
  if (undeclared !== undefined) {
    report(
      reportIssue,
      "INVALID_SCHEMA",
      "invalid_supported_construct",
      childPointer(pointer, "required"),
      `Required property ${undeclared} is not declared`,
    );
    valid = false;
  }
  const compiledProperties: PropertyModel[] = [];
  for (const name of Object.keys(properties).sort()) {
    const type = compileSchema(
      document,
      properties[name],
      childPointer(childPointer(pointer, "properties"), name),
      reportIssue,
      stack,
    );
    if (type === undefined) {
      valid = false;
    } else {
      compiledProperties.push({ name, required: requiredNames.has(name), type });
    }
  }
  return valid
    ? { kind: "object", additionalProperties: false, properties: compiledProperties }
    : undefined;
}

const reservedSdkMembers = new Set([
  "apiKey",
  "baseUrl",
  "constructor",
  "fetchImplementation",
  "request",
  "requestJson",
  "requestMultipart",
]);

export function invalidOperationIdReason(operationId: string): string | undefined {
  if (!/^[a-z][A-Za-z0-9]*$/.test(operationId)) {
    return "operationId must be lower camel case for generated consumer surfaces";
  }
  if (reservedSdkMembers.has(operationId)) {
    return `operationId ${operationId} conflicts with the generated SDK runtime`;
  }
  return undefined;
}

export function generatedOperationNames(operationId: string) {
  return {
    sdkMethod: operationId,
    cliCommand: operationId.replaceAll(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase(),
    mcpTool: operationId.replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase(),
  };
}
