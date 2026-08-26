export const compilerVersion = "0.0.0";

type JsonObject = Record<string, unknown>;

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

export interface SchemaModel {
  name: string;
  type: TypeModel;
}

export interface PathParameterModel {
  name: string;
  type: TypeModel;
}

export interface AuthenticationModel {
  name: string;
  type: "http";
  scheme: "bearer";
}

export interface OperationModel {
  operationId: string;
  method: "GET" | "POST";
  path: string;
  description: string;
  tag: string;
  authentication: AuthenticationModel;
  pathParameters: readonly PathParameterModel[];
  request?:
    | { kind: "json"; mediaType: "application/json"; schema: TypeModel }
    | {
        kind: "multipart";
        mediaType: "multipart/form-data";
        schema: TypeModel;
        file: { name: string };
      };
  success: { status: number; envelope: string; data: TypeModel };
  errors: readonly { status: number; schema: TypeModel }[];
  sdkMethod: string;
  cliCommand: string;
  mcpTool: string;
}

export interface ContractModel {
  title: string;
  version: string;
  schemas: readonly SchemaModel[];
  operations: readonly OperationModel[];
}

export class ContractError extends Error {
  constructor(
    readonly code: string,
    readonly pointer: string,
    message: string,
  ) {
    super(`${code} at ${pointer}: ${message}`);
    this.name = "ContractError";
  }
}

function objectAt(value: unknown, pointer: string): JsonObject {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new ContractError("INVALID_CONTRACT", pointer, "Expected an object");
  }
  return value as JsonObject;
}

function stringAt(value: unknown, pointer: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new ContractError("INVALID_CONTRACT", pointer, "Expected a non-empty string");
  }
  return value;
}

function assertKnownKeys(
  value: JsonObject,
  allowed: readonly string[],
  pointer: string,
  code = "UNSUPPORTED_CONSTRUCT",
): void {
  const allowedKeys = new Set(allowed);
  const unsupported = Object.keys(value).find((key) => !allowedKeys.has(key));
  if (unsupported !== undefined) {
    throw new ContractError(code, `${pointer}/${unsupported}`, `Unsupported key ${unsupported}`);
  }
}

function resolvePointer(document: JsonObject, reference: string, pointer: string): unknown {
  if (!reference.startsWith("#/")) {
    throw new ContractError("UNSUPPORTED_REFERENCE", pointer, "Only local references are supported");
  }
  let current: unknown = document;
  for (const encodedSegment of reference.slice(2).split("/")) {
    const segment = encodedSegment.replaceAll("~1", "/").replaceAll("~0", "~");
    const object = objectAt(current, pointer);
    if (!(segment in object)) {
      throw new ContractError("UNRESOLVED_REFERENCE", pointer, `Cannot resolve ${reference}`);
    }
    current = object[segment];
  }
  return current;
}

function referenceName(document: JsonObject, value: JsonObject, pointer: string): string {
  const reference = stringAt(value.$ref, `${pointer}/$ref`);
  resolvePointer(document, reference, `${pointer}/$ref`);
  const prefix = "#/components/schemas/";
  if (!reference.startsWith(prefix) || reference.slice(prefix.length).includes("/")) {
    throw new ContractError(
      "INVALID_SCHEMA_REFERENCE",
      `${pointer}/$ref`,
      "Expected a component schema reference",
    );
  }
  return reference.slice(prefix.length).replaceAll("~1", "/").replaceAll("~0", "~");
}

function responseAt(document: JsonObject, value: unknown, pointer: string): JsonObject {
  const response = objectAt(value, pointer);
  if (!("$ref" in response)) return response;
  assertKnownKeys(response, ["$ref"], pointer, "UNSUPPORTED_RESPONSE_REFERENCE");
  const reference = stringAt(response.$ref, `${pointer}/$ref`);
  if (!reference.startsWith("#/components/responses/")) {
    throw new ContractError(
      "INVALID_RESPONSE_REFERENCE",
      `${pointer}/$ref`,
      "Expected a local component response reference",
    );
  }
  return objectAt(resolvePointer(document, reference, `${pointer}/$ref`), `${pointer}/$ref`);
}

function compileType(document: JsonObject, value: unknown, pointer: string): TypeModel {
  const schema = objectAt(value, pointer);
  if ("$ref" in schema) {
    assertKnownKeys(schema, ["$ref"], pointer, "UNSUPPORTED_SCHEMA_KEYWORD");
    return { kind: "reference", name: referenceName(document, schema, pointer) };
  }
  if ("anyOf" in schema) {
    assertKnownKeys(
      schema,
      ["anyOf", "title", "description"],
      pointer,
      "UNSUPPORTED_SCHEMA_KEYWORD",
    );
    if (!Array.isArray(schema.anyOf) || schema.anyOf.length !== 2) {
      throw new ContractError(
        "UNSUPPORTED_SCHEMA_UNION",
        `${pointer}/anyOf`,
        "Only one value schema plus null is supported",
      );
    }
    const nullIndex = schema.anyOf.findIndex((item) => {
      if (item === null || typeof item !== "object" || Array.isArray(item)) return false;
      const candidate = item as JsonObject;
      return Object.keys(candidate).length === 1 && candidate.type === "null";
    });
    if (nullIndex === -1) {
      throw new ContractError(
        "UNSUPPORTED_SCHEMA_UNION",
        `${pointer}/anyOf`,
        "Only one value schema plus null is supported",
      );
    }
    const valueIndex = nullIndex === 0 ? 1 : 0;
    const compiled = compileType(
      document,
      schema.anyOf[valueIndex],
      `${pointer}/anyOf/${valueIndex}`,
    );
    if (compiled.kind === "nullable") {
      throw new ContractError(
        "UNSUPPORTED_SCHEMA_UNION",
        `${pointer}/anyOf`,
        "Nested nullable schemas are not supported",
      );
    }
    return { kind: "nullable", type: compiled };
  }

  const type = stringAt(schema.type, `${pointer}/type`);
  if (type === "string") {
    assertKnownKeys(
      schema,
      ["type", "title", "description", "enum", "format", "minLength"],
      pointer,
      "UNSUPPORTED_SCHEMA_KEYWORD",
    );
    if (schema.format === "binary") {
      if (schema.enum !== undefined || schema.minLength !== undefined) {
        throw new ContractError(
          "INVALID_BINARY_SCHEMA",
          pointer,
          "Binary strings cannot declare enum or minLength",
        );
      }
      return { kind: "binary" };
    }
    const compiled: {
      kind: "string";
      enum?: readonly string[];
      format?: string;
      minLength?: number;
    } = { kind: "string" };
    if (schema.enum !== undefined) {
      if (!Array.isArray(schema.enum) || schema.enum.some((item) => typeof item !== "string")) {
        throw new ContractError("INVALID_ENUM", `${pointer}/enum`, "Expected string values");
      }
      compiled.enum = [...schema.enum].sort();
    }
    if (schema.format !== undefined) {
      compiled.format = stringAt(schema.format, `${pointer}/format`);
    }
    if (schema.minLength !== undefined) {
      if (!Number.isInteger(schema.minLength) || Number(schema.minLength) < 0) {
        throw new ContractError("INVALID_SCHEMA", `${pointer}/minLength`, "Expected an integer");
      }
      compiled.minLength = Number(schema.minLength);
    }
    return compiled;
  }
  if (type === "number" || type === "integer" || type === "boolean") {
    assertKnownKeys(schema, ["type", "title", "description"], pointer, "UNSUPPORTED_SCHEMA_KEYWORD");
    return { kind: type };
  }
  if (type === "array") {
    assertKnownKeys(schema, ["type", "title", "description", "items"], pointer, "UNSUPPORTED_SCHEMA_KEYWORD");
    return { kind: "array", items: compileType(document, schema.items, `${pointer}/items`) };
  }
  if (type === "object") {
    assertKnownKeys(
      schema,
      ["type", "title", "description", "properties", "required", "additionalProperties"],
      pointer,
      "UNSUPPORTED_SCHEMA_KEYWORD",
    );
    if (schema.additionalProperties !== false) {
      throw new ContractError(
        "OPEN_OBJECT_SCHEMA",
        `${pointer}/additionalProperties`,
        "Generated objects must set additionalProperties to false",
      );
    }
    const properties = objectAt(schema.properties, `${pointer}/properties`);
    const required = schema.required;
    if (!Array.isArray(required) || required.some((item) => typeof item !== "string")) {
      throw new ContractError("INVALID_SCHEMA", `${pointer}/required`, "Expected string names");
    }
    const requiredNames = new Set(required);
    for (const name of requiredNames) {
      if (!(name in properties)) {
        throw new ContractError(
          "INVALID_SCHEMA",
          `${pointer}/required`,
          `Required property ${name} is not declared`,
        );
      }
    }
    return {
      kind: "object",
      additionalProperties: false,
      properties: Object.keys(properties)
        .sort()
        .map((name) => ({
          name,
          required: requiredNames.has(name),
          type: compileType(document, properties[name], `${pointer}/properties/${name}`),
        })),
    };
  }
  throw new ContractError("UNSUPPORTED_SCHEMA", `${pointer}/type`, `Unsupported type ${type}`);
}

function expectReference(type: TypeModel, pointer: string): string {
  if (type.kind !== "reference") {
    throw new ContractError("INVALID_SCHEMA_REFERENCE", pointer, "Expected a schema reference");
  }
  return type.name;
}

function camelToKebab(value: string): string {
  return value.replaceAll(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

function camelToSnake(value: string): string {
  return value.replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

export function compileOpenApi(value: unknown): ContractModel {
  const document = objectAt(value, "");
  const openapi = stringAt(document.openapi, "/openapi");
  if (!openapi.startsWith("3.1.")) {
    throw new ContractError("UNSUPPORTED_OPENAPI_VERSION", "/openapi", "Expected OpenAPI 3.1");
  }

  const info = objectAt(document.info, "/info");
  const components = objectAt(document.components, "/components");
  const schemaValues = objectAt(components.schemas, "/components/schemas");
  const schemas = Object.keys(schemaValues)
    .sort()
    .map((name) => ({
      name,
      type: compileType(document, schemaValues[name], `/components/schemas/${name}`),
    }));
  const schemaByName = new Map(schemas.map((schema) => [schema.name, schema]));

  const securitySchemes = objectAt(components.securitySchemes, "/components/securitySchemes");
  const bearerScheme = objectAt(securitySchemes.KitaBearer, "/components/securitySchemes/KitaBearer");
  if (bearerScheme.type !== "http" || bearerScheme.scheme !== "bearer") {
    throw new ContractError(
      "UNSUPPORTED_SECURITY_SCHEME",
      "/components/securitySchemes/KitaBearer",
      "Expected HTTP bearer authentication",
    );
  }
  const authentication: AuthenticationModel = {
    name: "KitaBearer",
    type: "http",
    scheme: "bearer",
  };

  const operations: OperationModel[] = [];
  const operationIds = new Set<string>();
  const paths = objectAt(document.paths, "/paths");
  for (const path of Object.keys(paths).sort()) {
    const pathItem = objectAt(paths[path], `/paths/${path}`);
    for (const method of Object.keys(pathItem).sort()) {
      if (method !== "get" && method !== "post") {
        throw new ContractError(
          "UNSUPPORTED_METHOD",
          `/paths/${path}/${method}`,
          "Only GET and POST are supported",
        );
      }
      const pointer = `/paths/${path}/${method}`;
      const operation = objectAt(pathItem[method], pointer);
      assertKnownKeys(
        operation,
        [
          "description",
          "operationId",
          "parameters",
          "requestBody",
          "responses",
          "security",
          "summary",
          "tags",
        ],
        pointer,
      );
      const operationId = stringAt(operation.operationId, `${pointer}/operationId`);
      if (operationIds.has(operationId)) {
        throw new ContractError("DUPLICATE_OPERATION_ID", `${pointer}/operationId`, operationId);
      }
      operationIds.add(operationId);
      const description = stringAt(operation.description, `${pointer}/description`);
      if (!Array.isArray(operation.tags) || operation.tags.length === 0) {
        throw new ContractError("MISSING_TAG", `${pointer}/tags`, "Expected at least one tag");
      }
      const tag = stringAt(operation.tags[0], `${pointer}/tags/0`);
      const security = operation.security;
      if (!Array.isArray(security) || security.length !== 1) {
        throw new ContractError("AMBIGUOUS_AUTH", `${pointer}/security`, "Expected one bearer alternative");
      }
      const securityRequirement = objectAt(security[0], `${pointer}/security/0`);
      if (
        Object.keys(securityRequirement).length !== 1 ||
        !Array.isArray(securityRequirement.KitaBearer) ||
        securityRequirement.KitaBearer.length !== 0
      ) {
        throw new ContractError("AMBIGUOUS_AUTH", `${pointer}/security`, "Expected KitaBearer only");
      }

      const parameterValues = operation.parameters ?? [];
      if (!Array.isArray(parameterValues)) {
        throw new ContractError("INVALID_PARAMETERS", `${pointer}/parameters`, "Expected an array");
      }
      const pathParameterNames = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
      const pathParameters = parameterValues.map((value, index): PathParameterModel => {
        const parameterPointer = `${pointer}/parameters/${index}`;
        const parameter = objectAt(value, parameterPointer);
        assertKnownKeys(
          parameter,
          ["description", "in", "name", "required", "schema"],
          parameterPointer,
        );
        if (parameter.in !== "path") {
          throw new ContractError(
            "UNSUPPORTED_PARAMETER_LOCATION",
            `${parameterPointer}/in`,
            "Only path parameters are supported",
          );
        }
        const name = stringAt(parameter.name, `${parameterPointer}/name`);
        if (parameter.required !== true) {
          throw new ContractError(
            "OPTIONAL_PATH_PARAMETER",
            `${parameterPointer}/required`,
            "Path parameters must be required",
          );
        }
        if (!pathParameterNames.includes(name)) {
          throw new ContractError(
            "EXTRA_PATH_PARAMETER",
            parameterPointer,
            `${name} is not present in the path template`,
          );
        }
        const type = compileType(document, parameter.schema, `${parameterPointer}/schema`);
        if (type.kind !== "string") {
          throw new ContractError(
            "UNSUPPORTED_PATH_PARAMETER",
            `${parameterPointer}/schema`,
            "Only string path parameters are supported",
          );
        }
        return { name, type };
      });
      if (new Set(pathParameters.map((parameter) => parameter.name)).size !== pathParameters.length) {
        throw new ContractError(
          "DUPLICATE_PATH_PARAMETER",
          `${pointer}/parameters`,
          "Path parameter names must be unique",
        );
      }
      const missingPathParameter = pathParameterNames.find(
        (name) => !pathParameters.some((parameter) => parameter.name === name),
      );
      if (missingPathParameter !== undefined) {
        throw new ContractError(
          "MISSING_PATH_PARAMETER",
          `${pointer}/parameters`,
          `${missingPathParameter} is not declared`,
        );
      }

      let request: OperationModel["request"];
      if (operation.requestBody !== undefined) {
        const requestBody = objectAt(operation.requestBody, `${pointer}/requestBody`);
        assertKnownKeys(requestBody, ["content", "required"], `${pointer}/requestBody`);
        if (requestBody.required !== true) {
          throw new ContractError("OPTIONAL_REQUEST_BODY", `${pointer}/requestBody/required`, "Expected true");
        }
        const requestContent = objectAt(requestBody.content, `${pointer}/requestBody/content`);
        const mediaTypes = Object.keys(requestContent);
        if (
          mediaTypes.length !== 1 ||
          (mediaTypes[0] !== "application/json" && mediaTypes[0] !== "multipart/form-data")
        ) {
          throw new ContractError(
            "UNSUPPORTED_REQUEST_MEDIA_TYPE",
            `${pointer}/requestBody/content`,
            "Expected exactly application/json or multipart/form-data",
          );
        }
        const requestMediaType = mediaTypes[0];
        if (requestMediaType === undefined) {
          throw new ContractError(
            "UNSUPPORTED_REQUEST_MEDIA_TYPE",
            `${pointer}/requestBody/content`,
            "Missing media type",
          );
        }
        const requestMediaPointer = `${pointer}/requestBody/content/${requestMediaType.replace("/", "~1")}`;
        const requestMedia = objectAt(
          requestContent[requestMediaType],
          requestMediaPointer,
        );
        assertKnownKeys(requestMedia, ["schema"], requestMediaPointer);
        const requestSchema = compileType(
          document,
          requestMedia.schema,
          `${requestMediaPointer}/schema`,
        );
        const requestSchemaName = expectReference(requestSchema, `${requestMediaPointer}/schema`);
        if (requestMediaType === "application/json") {
          request = { kind: "json", mediaType: requestMediaType, schema: requestSchema };
        } else {
          const multipartSchema = schemaByName.get(requestSchemaName)?.type;
          if (
            multipartSchema?.kind !== "object" ||
            multipartSchema.properties.length !== 1 ||
            multipartSchema.properties[0]?.name !== "file" ||
            multipartSchema.properties[0].required !== true ||
            multipartSchema.properties[0].type.kind !== "binary"
          ) {
            throw new ContractError(
              "INVALID_MULTIPART_REQUEST",
              `${requestMediaPointer}/schema`,
              "Expected exactly one required binary field named file",
            );
          }
          request = {
            kind: "multipart",
            mediaType: requestMediaType,
            schema: requestSchema,
            file: { name: "file" },
          };
        }
      }

      const responses = objectAt(operation.responses, `${pointer}/responses`);
      const successCodes = Object.keys(responses).filter((code) => /^2\d\d$/.test(code));
      if (successCodes.length !== 1) {
        throw new ContractError(
          "AMBIGUOUS_SUCCESS_RESPONSE",
          `${pointer}/responses`,
          "Expected exactly one declared 2xx response",
        );
      }
      const successCode = successCodes[0];
      if (successCode === undefined) {
        throw new ContractError("MISSING_SUCCESS_RESPONSE", `${pointer}/responses`, "Expected a 2xx response");
      }
      const success = responseAt(document, responses[successCode], `${pointer}/responses/${successCode}`);
      assertKnownKeys(success, ["content", "description"], `${pointer}/responses/${successCode}`);
      const successContent = objectAt(success.content, `${pointer}/responses/${successCode}/content`);
      if (Object.keys(successContent).join() !== "application/json") {
        throw new ContractError(
          "UNSUPPORTED_RESPONSE_MEDIA_TYPE",
          `${pointer}/responses/${successCode}/content`,
          "Expected exactly application/json",
        );
      }
      const successMedia = objectAt(
        successContent["application/json"],
        `${pointer}/responses/${successCode}/content/application~1json`,
      );
      const envelopeType = compileType(
        document,
        successMedia.schema,
        `${pointer}/responses/${successCode}/content/application~1json/schema`,
      );
      const envelopeName = expectReference(envelopeType, `${pointer}/responses/${successCode}`);
      const envelope = schemaByName.get(envelopeName);
      if (envelope?.type.kind !== "object") {
        throw new ContractError("INVALID_SUCCESS_ENVELOPE", `${pointer}/responses/${successCode}`, "Expected an object");
      }
      const envelopeProperties = envelope.type.properties;
      const dataProperty = envelopeProperties.find((property) => property.name === "data");
      if (envelopeProperties.length !== 1 || dataProperty?.required !== true) {
        throw new ContractError(
          "INVALID_SUCCESS_ENVELOPE",
          `${pointer}/responses/${successCode}`,
          "Expected exactly one required data property",
        );
      }
      expectReference(dataProperty.type, `${pointer}/responses/${successCode}/data`);

      const errors = Object.keys(responses)
        .filter((code) => /^[45]\d\d$/.test(code))
        .sort()
        .map((code) => {
          const response = responseAt(document, responses[code], `${pointer}/responses/${code}`);
          assertKnownKeys(response, ["content", "description"], `${pointer}/responses/${code}`);
          const content = objectAt(response.content, `${pointer}/responses/${code}/content`);
          if (Object.keys(content).join() !== "application/json") {
            throw new ContractError(
              "UNSUPPORTED_RESPONSE_MEDIA_TYPE",
              `${pointer}/responses/${code}/content`,
              "Expected exactly application/json",
            );
          }
          const media = objectAt(
            content["application/json"],
            `${pointer}/responses/${code}/content/application~1json`,
          );
          return {
            status: Number(code),
            schema: compileType(
              document,
              media.schema,
              `${pointer}/responses/${code}/content/application~1json/schema`,
            ),
          };
        });
      if (errors.length === 0) {
        throw new ContractError("MISSING_ERROR_RESPONSE", `${pointer}/responses`, "Expected errors");
      }
      for (const error of errors) {
        const errorName = expectReference(error.schema, `${pointer}/responses/${error.status}`);
        const errorModel = schemaByName.get(errorName)?.type;
        if (
          errorModel?.kind !== "object" ||
          errorModel.properties.length !== 2 ||
          errorModel.properties.some(
            (property) =>
              !property.required ||
              property.type.kind !== "string" ||
              (property.name !== "code" && property.name !== "message"),
          )
        ) {
          throw new ContractError(
            "INVALID_ERROR_RESPONSE",
            `${pointer}/responses/${error.status}`,
            "Expected required string code and message properties",
          );
        }
      }

      operations.push({
        operationId,
        method: method.toUpperCase() as "GET" | "POST",
        path,
        description,
        tag,
        authentication,
        pathParameters,
        ...(request === undefined ? {} : { request }),
        success: { status: Number(successCode), envelope: envelopeName, data: dataProperty.type },
        errors,
        sdkMethod: operationId,
        cliCommand: camelToKebab(operationId),
        mcpTool: camelToSnake(operationId),
      });
    }
  }

  return {
    title: stringAt(info.title, "/info/title"),
    version: stringAt(info.version, "/info/version"),
    schemas,
    operations,
  };
}

export function schemaToJsonSchema(contract: ContractModel, type: TypeModel): JsonObject {
  if (type.kind === "reference") {
    const schema = contract.schemas.find((candidate) => candidate.name === type.name);
    if (schema === undefined) throw new Error(`Missing normalized schema ${type.name}`);
    return schemaToJsonSchema(contract, schema.type);
  }
  if (type.kind === "binary") return { type: "string", format: "binary" };
  if (type.kind === "nullable") {
    return { anyOf: [schemaToJsonSchema(contract, type.type), { type: "null" }] };
  }
  if (type.kind === "string") {
    return {
      type: "string",
      ...(type.enum === undefined ? {} : { enum: [...type.enum] }),
      ...(type.format === undefined ? {} : { format: type.format }),
      ...(type.minLength === undefined ? {} : { minLength: type.minLength }),
    };
  }
  if (type.kind === "number" || type.kind === "integer" || type.kind === "boolean") {
    return { type: type.kind };
  }
  if (type.kind === "array") {
    return { type: "array", items: schemaToJsonSchema(contract, type.items) };
  }
  return {
    type: "object",
    additionalProperties: false,
    properties: Object.fromEntries(
      type.properties.map((property) => [property.name, schemaToJsonSchema(contract, property.type)]),
    ),
    required: type.properties.filter((property) => property.required).map((property) => property.name),
  };
}

export {
  analyzeOpenApiCompatibility,
  renderCompatibilityJson,
  renderCompatibilityMarkdown,
  type CompatibilityDiagnostic,
  type CompatibilityOperation,
  type CompatibilityReport,
  type DiagnosticCategory,
} from "./compatibility.js";
