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
  type SchemaIssue,
  type TypeModel,
} from "./subset.js";

export { compilerVersion } from "./version.js";
export type { PropertyModel, TypeModel } from "./subset.js";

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
    readonly reason: string,
    readonly operationId?: string,
  ) {
    super(`${code} at ${pointer}: ${reason}`);
    this.name = "ContractError";
  }
}

function throwIssue(issue: SchemaIssue): never {
  throw new ContractError(issue.code, issue.pointer, issue.reason);
}

function objectAt(value: JsonInput, pointer: string): JsonObject {
  if (!isJsonObject(value)) {
    throw new ContractError("INVALID_CONTRACT", pointer, "Expected an object");
  }
  return value;
}

function stringAt(value: JsonInput, pointer: string): string {
  if (!isString(value) || value.length === 0) {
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
    throw new ContractError(
      code,
      childPointer(pointer, unsupported),
      `Unsupported key ${unsupported}`,
    );
  }
}

function responseAt(document: JsonObject, value: JsonInput, pointer: string): JsonObject {
  const response = objectAt(value, pointer);
  if (!("$ref" in response)) return response;
  assertKnownKeys(response, ["$ref"], pointer, "UNSUPPORTED_RESPONSE_REFERENCE");
  const resolved = resolveLocalReference(
    document,
    response.$ref,
    childPointer(pointer, "$ref"),
    "responses",
    throwIssue,
  );
  return objectAt(resolved?.value, resolved?.pointer ?? childPointer(pointer, "$ref"));
}

function compileType(document: JsonObject, value: JsonInput, pointer: string): TypeModel {
  const compiled = compileSchema(document, value, pointer, throwIssue);
  if (compiled === undefined) throw new Error("Schema validation did not report an issue");
  return compiled;
}

function expectReference(type: TypeModel, pointer: string): string {
  if (type.kind !== "reference") {
    throw new ContractError("INVALID_SCHEMA_REFERENCE", pointer, "Expected a schema reference");
  }
  return type.name;
}

export function compileOpenApi(value: JsonValue): ContractModel {
  const document = objectAt(value, "");
  const openapi = stringAt(document.openapi, "/openapi");
  if (!openapi.startsWith("3.1.")) {
    throw new ContractError("UNSUPPORTED_OPENAPI_VERSION", "/openapi", "Expected OpenAPI 3.1");
  }

  const info = objectAt(document.info, "/info");
  const components = objectAt(document.components, "/components");
  const schemaValues = objectAt(components.schemas, "/components/schemas");
  const schemaByName = new Map<string, SchemaModel>();
  const compileComponent = (name: string): SchemaModel => {
    const existing = schemaByName.get(name);
    if (existing !== undefined) return existing;
    const schema = {
      name,
      type: compileType(
        document,
        schemaValues[name],
        childPointer("/components/schemas", name),
      ),
    };
    schemaByName.set(name, schema);
    return schema;
  };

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
  const cliCommands = new Map<string, string>();
  const mcpTools = new Map<string, string>();
  const paths = objectAt(document.paths, "/paths");
  for (const path of Object.keys(paths).sort()) {
    const pathPointer = childPointer("/paths", path);
    const pathItem = objectAt(paths[path], pathPointer);
    for (const method of Object.keys(pathItem).sort()) {
      const pointer = childPointer(pathPointer, method);
      const operationValue = pathItem[method];
      const availableOperationId =
        isJsonObject(operationValue) &&
        isString(operationValue.operationId) &&
        operationValue.operationId.length > 0
          ? operationValue.operationId
          : undefined;
      try {
        if (method !== "get" && method !== "post") {
          throw new ContractError(
            "UNSUPPORTED_METHOD",
            pointer,
            "Only GET and POST are supported",
          );
        }
        const operation = objectAt(operationValue, pointer);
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
        const operationIdPointer = childPointer(pointer, "operationId");
        const operationId = stringAt(operation.operationId, operationIdPointer);
        const invalidOperationId = invalidOperationIdReason(operationId);
        if (invalidOperationId !== undefined) {
          throw new ContractError(
            "INVALID_OPERATION_ID",
            operationIdPointer,
            invalidOperationId,
          );
        }
        if (operationIds.has(operationId)) {
          throw new ContractError("DUPLICATE_OPERATION_ID", operationIdPointer, operationId);
        }
        operationIds.add(operationId);
        const generatedNames = generatedOperationNames(operationId);
        const generatedNameCollisions = [
          ...(cliCommands.has(generatedNames.cliCommand)
            ? [`CLI command ${generatedNames.cliCommand} from ${cliCommands.get(generatedNames.cliCommand)}`]
            : []),
          ...(mcpTools.has(generatedNames.mcpTool)
            ? [`MCP tool ${generatedNames.mcpTool} from ${mcpTools.get(generatedNames.mcpTool)}`]
            : []),
        ];
        if (generatedNameCollisions.length > 0) {
          throw new ContractError(
            "DUPLICATE_GENERATED_OPERATION_NAME",
            operationIdPointer,
            `Generated surface collision with ${generatedNameCollisions.join(" and ")}`,
          );
        }
        cliCommands.set(generatedNames.cliCommand, operationId);
        mcpTools.set(generatedNames.mcpTool, operationId);
        const description = stringAt(operation.description, childPointer(pointer, "description"));
        if (!Array.isArray(operation.tags) || operation.tags.length === 0) {
          throw new ContractError("MISSING_TAG", childPointer(pointer, "tags"), "Expected at least one tag");
        }
        const tag = stringAt(operation.tags[0], childPointer(childPointer(pointer, "tags"), 0));
        const security = operation.security;
        if (!Array.isArray(security) || security.length !== 1) {
          throw new ContractError("AMBIGUOUS_AUTH", childPointer(pointer, "security"), "Expected one bearer alternative");
        }
        const securityPointer = childPointer(pointer, "security");
        const securityRequirement = objectAt(security[0], childPointer(securityPointer, 0));
        if (
          Object.keys(securityRequirement).length !== 1 ||
          !Array.isArray(securityRequirement.KitaBearer) ||
          securityRequirement.KitaBearer.length !== 0
        ) {
          throw new ContractError("AMBIGUOUS_AUTH", securityPointer, "Expected KitaBearer only");
        }

        const parameterValues = operation.parameters ?? [];
        const parametersPointer = childPointer(pointer, "parameters");
        if (!Array.isArray(parameterValues)) {
          throw new ContractError("INVALID_PARAMETERS", parametersPointer, "Expected an array");
        }
        const pathParameterNames = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
        const pathParameters = parameterValues.map((value, index): PathParameterModel => {
          const parameterPointer = childPointer(parametersPointer, index);
          const parameter = objectAt(value, parameterPointer);
          assertKnownKeys(
            parameter,
            ["description", "in", "name", "required", "schema"],
            parameterPointer,
          );
          if (parameter.in !== "path") {
            throw new ContractError(
              "UNSUPPORTED_PARAMETER_LOCATION",
              childPointer(parameterPointer, "in"),
              "Only path parameters are supported",
            );
          }
          const name = stringAt(parameter.name, childPointer(parameterPointer, "name"));
          if (parameter.required !== true) {
            throw new ContractError(
              "OPTIONAL_PATH_PARAMETER",
              childPointer(parameterPointer, "required"),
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
          const parameterSchemaPointer = childPointer(parameterPointer, "schema");
          const type = compileType(document, parameter.schema, parameterSchemaPointer);
          if (type.kind !== "string") {
            throw new ContractError(
              "UNSUPPORTED_PATH_PARAMETER",
              parameterSchemaPointer,
              "Only string path parameters are supported",
            );
          }
          return { name, type };
        });
        if (new Set(pathParameters.map((parameter) => parameter.name)).size !== pathParameters.length) {
          throw new ContractError(
            "DUPLICATE_PATH_PARAMETER",
            parametersPointer,
            "Path parameter names must be unique",
          );
        }
        const missingPathParameter = pathParameterNames.find(
          (name) => !pathParameters.some((parameter) => parameter.name === name),
        );
        if (missingPathParameter !== undefined) {
          throw new ContractError(
            "MISSING_PATH_PARAMETER",
            parametersPointer,
            `${missingPathParameter} is not declared`,
          );
        }

        let request: OperationModel["request"];
        if (operation.requestBody !== undefined) {
          const requestBodyPointer = childPointer(pointer, "requestBody");
          const requestBody = objectAt(operation.requestBody, requestBodyPointer);
          assertKnownKeys(requestBody, ["content", "required"], requestBodyPointer);
          if (requestBody.required !== true) {
            throw new ContractError(
              "OPTIONAL_REQUEST_BODY",
              childPointer(requestBodyPointer, "required"),
              "Expected true",
            );
          }
          const requestContentPointer = childPointer(requestBodyPointer, "content");
          const requestContent = objectAt(requestBody.content, requestContentPointer);
          const mediaTypes = Object.keys(requestContent);
          if (
            mediaTypes.length !== 1 ||
            (mediaTypes[0] !== "application/json" && mediaTypes[0] !== "multipart/form-data")
          ) {
            throw new ContractError(
              "UNSUPPORTED_REQUEST_MEDIA_TYPE",
              requestContentPointer,
              "Expected exactly application/json or multipart/form-data",
            );
          }
          const requestMediaType = mediaTypes[0];
          if (requestMediaType === undefined) {
            throw new ContractError(
              "UNSUPPORTED_REQUEST_MEDIA_TYPE",
              requestContentPointer,
              "Missing media type",
            );
          }
          const requestMediaPointer = childPointer(requestContentPointer, requestMediaType);
          const requestMedia = objectAt(
            requestContent[requestMediaType],
            requestMediaPointer,
          );
          assertKnownKeys(requestMedia, ["schema"], requestMediaPointer);
          const requestSchemaPointer = childPointer(requestMediaPointer, "schema");
          const requestSchema = compileType(
            document,
            requestMedia.schema,
            requestSchemaPointer,
          );
          const requestSchemaName = expectReference(requestSchema, requestSchemaPointer);
          if (requestMediaType === "application/json") {
            request = { kind: "json", mediaType: requestMediaType, schema: requestSchema };
          } else {
            const multipartSchema = compileComponent(requestSchemaName).type;
            if (
              multipartSchema?.kind !== "object" ||
              multipartSchema.properties.length !== 1 ||
              multipartSchema.properties[0]?.name !== "file" ||
              multipartSchema.properties[0].required !== true ||
              multipartSchema.properties[0].type.kind !== "binary"
            ) {
              throw new ContractError(
                "INVALID_MULTIPART_REQUEST",
                requestSchemaPointer,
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

        const responsesPointer = childPointer(pointer, "responses");
        const responses = objectAt(operation.responses, responsesPointer);
        const successCodes = Object.keys(responses).filter((code) => /^2\d\d$/.test(code));
        if (successCodes.length !== 1) {
          throw new ContractError(
            "AMBIGUOUS_SUCCESS_RESPONSE",
            responsesPointer,
            "Expected exactly one declared 2xx response",
          );
        }
        const successCode = successCodes[0];
        if (successCode === undefined) {
          throw new ContractError("MISSING_SUCCESS_RESPONSE", responsesPointer, "Expected a 2xx response");
        }
        const successResponsePointer = childPointer(responsesPointer, successCode);
        const success = responseAt(document, responses[successCode], successResponsePointer);
        assertKnownKeys(success, ["content", "description"], successResponsePointer);
        const successContentPointer = childPointer(successResponsePointer, "content");
        const successContent = objectAt(success.content, successContentPointer);
        if (Object.keys(successContent).join() !== "application/json") {
          throw new ContractError(
            "UNSUPPORTED_RESPONSE_MEDIA_TYPE",
            successContentPointer,
            "Expected exactly application/json",
          );
        }
        const successMediaPointer = childPointer(successContentPointer, "application/json");
        const successMedia = objectAt(successContent["application/json"], successMediaPointer);
        const successSchemaPointer = childPointer(successMediaPointer, "schema");
        const envelopeType = compileType(
          document,
          successMedia.schema,
          successSchemaPointer,
        );
        const envelopeName = expectReference(envelopeType, successResponsePointer);
        const envelope = compileComponent(envelopeName);
        if (envelope?.type.kind !== "object") {
          throw new ContractError("INVALID_SUCCESS_ENVELOPE", successResponsePointer, "Expected an object");
        }
        const envelopeProperties = envelope.type.properties;
        const dataProperty = envelopeProperties.find((property) => property.name === "data");
        if (envelopeProperties.length !== 1 || dataProperty?.required !== true) {
          throw new ContractError(
            "INVALID_SUCCESS_ENVELOPE",
            successResponsePointer,
            "Expected exactly one required data property",
          );
        }
        const errors = Object.keys(responses)
          .filter((code) => /^[45]\d\d$/.test(code))
          .sort()
          .map((code) => {
            const responsePointer = childPointer(responsesPointer, code);
            const response = responseAt(document, responses[code], responsePointer);
            assertKnownKeys(response, ["content", "description"], responsePointer);
            const contentPointer = childPointer(responsePointer, "content");
            const content = objectAt(response.content, contentPointer);
            if (Object.keys(content).join() !== "application/json") {
              throw new ContractError(
                "UNSUPPORTED_RESPONSE_MEDIA_TYPE",
                contentPointer,
                "Expected exactly application/json",
              );
            }
            const mediaPointer = childPointer(contentPointer, "application/json");
            const media = objectAt(content["application/json"], mediaPointer);
            return {
              status: Number(code),
              schema: compileType(
                document,
                media.schema,
                childPointer(mediaPointer, "schema"),
              ),
            };
          });
        if (errors.length === 0) {
          throw new ContractError("MISSING_ERROR_RESPONSE", responsesPointer, "Expected errors");
        }
        for (const error of errors) {
          const errorResponsePointer = childPointer(responsesPointer, error.status);
          const errorName = expectReference(error.schema, errorResponsePointer);
          const errorModel = compileComponent(errorName).type;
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
              errorResponsePointer,
              "Expected required string code and message properties",
            );
          }
        }

        const compiledOperation: OperationModel = {
          operationId,
          method: method === "get" ? "GET" : "POST",
          path,
          description,
          tag,
          authentication,
          pathParameters,
          success: { status: Number(successCode), envelope: envelopeName, data: dataProperty.type },
          errors,
          ...generatedNames,
        };
        if (request !== undefined) compiledOperation.request = request;
        operations.push(compiledOperation);
      } catch (error) {
        if (
          error instanceof ContractError &&
          error.operationId === undefined &&
          availableOperationId !== undefined
        ) {
          throw new ContractError(
            error.code,
            error.pointer,
            error.reason,
            availableOperationId,
          );
        }
        throw error;
      }
    }
  }

  const schemas = Object.keys(schemaValues).sort().map(compileComponent);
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
    const schema: JsonObject = { type: "string" };
    if (type.enum !== undefined) schema.enum = [...type.enum];
    if (type.format !== undefined) schema.format = type.format;
    if (type.minLength !== undefined) schema.minLength = type.minLength;
    return schema;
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
