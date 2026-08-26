import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import * as ts from "typescript";

import {
  ContractError,
  analyzeOpenApiCompatibility,
  compileOpenApi,
  renderCompatibilityJson,
  renderCompatibilityMarkdown,
} from "../src/index.js";
import { generateArtifacts } from "../src/generate.js";
import { compatibilityFixtures } from "./fixtures/compatibility.js";

async function goldenContract(): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile("contracts/golden.openapi.json", "utf8")) as Record<string, unknown>;
}

async function reconstructedContract(): Promise<Record<string, unknown>> {
  return Bun.YAML.parse(
    await readFile("docs/kita-underwriter-reconstructed.openapi.yaml", "utf8"),
  ) as Record<string, unknown>;
}

function typeScriptDiagnostics(source: string): readonly string[] {
  const fileName = "/generated-sdk.ts";
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    noEmit: true,
    strict: true,
    skipLibCheck: true,
  };
  const host = ts.createCompilerHost(options);
  const readSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (requested, languageVersion, onError, shouldCreateNewSourceFile) =>
    requested === fileName
      ? ts.createSourceFile(fileName, source, languageVersion, true)
      : readSourceFile(requested, languageVersion, onError, shouldCreateNewSourceFile);
  host.fileExists = (requested) => requested === fileName || ts.sys.fileExists(requested);
  host.readFile = (requested) => requested === fileName ? source : ts.sys.readFile(requested);
  return ts.getPreEmitDiagnostics(ts.createProgram([fileName], options, host)).map((diagnostic) =>
    ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
  );
}

describe("the supported contract", () => {
  test("keeps all eight golden operations diagnostic-free", async () => {
    const report = analyzeOpenApiCompatibility(await goldenContract());

    expect(report.summary).toEqual({
      operationCount: 8,
      compatibleOperationCount: 8,
      rejectedOperationCount: 0,
      diagnosticCount: 0,
    });
    expect(report.diagnostics).toEqual([]);
  });

  test("normalizes every consumer fact once", async () => {
    const model = compileOpenApi(await goldenContract());

    expect(model.operations).toEqual([
      {
        operationId: "createApplication",
        method: "POST",
        path: "/api/v1/applications",
        description: "Creates an application for a named borrower.",
        tag: "Applications",
        authentication: { name: "KitaBearer", type: "http", scheme: "bearer" },
        pathParameters: [],
        request: {
          kind: "json",
          mediaType: "application/json",
          schema: { kind: "reference", name: "ApplicationCreateRequest" },
        },
        success: {
          status: 201,
          envelope: "ApplicationEnvelope",
          data: { kind: "reference", name: "Application" },
        },
        errors: [
          { status: 401, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 422, schema: { kind: "reference", name: "ErrorResponse" } },
        ],
        sdkMethod: "createApplication",
        cliCommand: "create-application",
        mcpTool: "create_application",
      },
      {
        operationId: "getApplication",
        method: "GET",
        path: "/api/v1/applications/{id}",
        description: "Retrieves an application by identifier.",
        tag: "Applications",
        authentication: { name: "KitaBearer", type: "http", scheme: "bearer" },
        pathParameters: [
          {
            name: "id",
            type: { kind: "string", minLength: 1 },
          },
        ],
        success: {
          status: 200,
          envelope: "ApplicationEnvelope",
          data: { kind: "reference", name: "Application" },
        },
        errors: [
          { status: 401, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 404, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 422, schema: { kind: "reference", name: "ErrorResponse" } },
        ],
        sdkMethod: "getApplication",
        cliCommand: "get-application",
        mcpTool: "get_application",
      },
      {
        operationId: "startAssessment",
        method: "POST",
        path: "/api/v1/applications/{id}/assessment/run",
        description: "Starts a durable assessment for an application with an uploaded document.",
        tag: "Assessments",
        authentication: { name: "KitaBearer", type: "http", scheme: "bearer" },
        pathParameters: [{ name: "id", type: { kind: "string", minLength: 1 } }],
        success: {
          status: 202,
          envelope: "OperationEnvelope",
          data: { kind: "reference", name: "Operation" },
        },
        errors: [
          { status: 401, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 404, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 409, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 422, schema: { kind: "reference", name: "ErrorResponse" } },
        ],
        sdkMethod: "startAssessment",
        cliCommand: "start-assessment",
        mcpTool: "start_assessment",
      },
      {
        operationId: "getCreditPicture",
        method: "GET",
        path: "/api/v1/applications/{id}/credit",
        description: "Retrieves the deterministic credit picture after assessment succeeds.",
        tag: "Assessments",
        authentication: { name: "KitaBearer", type: "http", scheme: "bearer" },
        pathParameters: [{ name: "id", type: { kind: "string", minLength: 1 } }],
        success: {
          status: 200,
          envelope: "CreditPictureEnvelope",
          data: { kind: "reference", name: "CreditPicture" },
        },
        errors: [
          { status: 401, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 404, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 409, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 422, schema: { kind: "reference", name: "ErrorResponse" } },
        ],
        sdkMethod: "getCreditPicture",
        cliCommand: "get-credit-picture",
        mcpTool: "get_credit_picture",
      },
      {
        operationId: "uploadDocument",
        method: "POST",
        path: "/api/v1/applications/{id}/documents",
        description: "Attaches one financial document to an existing application.",
        tag: "Documents",
        authentication: { name: "KitaBearer", type: "http", scheme: "bearer" },
        pathParameters: [{ name: "id", type: { kind: "string" } }],
        request: {
          kind: "multipart",
          mediaType: "multipart/form-data",
          schema: { kind: "reference", name: "DocumentUploadRequest" },
          file: { name: "file" },
        },
        success: {
          status: 201,
          envelope: "DocumentEnvelope",
          data: { kind: "reference", name: "Document" },
        },
        errors: [
          { status: 401, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 404, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 422, schema: { kind: "reference", name: "ErrorResponse" } },
        ],
        sdkMethod: "uploadDocument",
        cliCommand: "upload-document",
        mcpTool: "upload_document",
      },
      {
        operationId: "getMemo",
        method: "GET",
        path: "/api/v1/applications/{id}/memo",
        description: "Retrieves the deterministic credit memo after generation succeeds.",
        tag: "Memos",
        authentication: { name: "KitaBearer", type: "http", scheme: "bearer" },
        pathParameters: [{ name: "id", type: { kind: "string", minLength: 1 } }],
        success: {
          status: 200,
          envelope: "CreditMemoEnvelope",
          data: { kind: "reference", name: "CreditMemo" },
        },
        errors: [
          { status: 401, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 404, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 409, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 422, schema: { kind: "reference", name: "ErrorResponse" } },
        ],
        sdkMethod: "getMemo",
        cliCommand: "get-memo",
        mcpTool: "get_memo",
      },
      {
        operationId: "generateMemo",
        method: "POST",
        path: "/api/v1/applications/{id}/memo/generate",
        description: "Starts durable memo generation after the credit picture is ready.",
        tag: "Memos",
        authentication: { name: "KitaBearer", type: "http", scheme: "bearer" },
        pathParameters: [{ name: "id", type: { kind: "string", minLength: 1 } }],
        success: {
          status: 202,
          envelope: "OperationEnvelope",
          data: { kind: "reference", name: "Operation" },
        },
        errors: [
          { status: 401, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 404, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 409, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 422, schema: { kind: "reference", name: "ErrorResponse" } },
        ],
        sdkMethod: "generateMemo",
        cliCommand: "generate-memo",
        mcpTool: "generate_memo",
      },
      {
        operationId: "getOperation",
        method: "GET",
        path: "/api/v1/operations/{id}",
        description: "Retrieves the current state of a durable operation.",
        tag: "Operations",
        authentication: { name: "KitaBearer", type: "http", scheme: "bearer" },
        pathParameters: [{ name: "id", type: { kind: "string", minLength: 1 } }],
        success: {
          status: 200,
          envelope: "OperationEnvelope",
          data: { kind: "reference", name: "Operation" },
        },
        errors: [
          { status: 401, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 404, schema: { kind: "reference", name: "ErrorResponse" } },
          { status: 422, schema: { kind: "reference", name: "ErrorResponse" } },
        ],
        sdkMethod: "getOperation",
        cliCommand: "get-operation",
        mcpTool: "get_operation",
      },
    ]);
    expect(model.schemas.find((schema) => schema.name === "ApplicationStatus")?.type).toEqual({
      kind: "string",
      enum: ["created"],
    });
    expect(model.schemas.find((schema) => schema.name === "OperationKind")?.type).toEqual({
      kind: "string",
      enum: ["assessment", "memo"],
    });
    expect(model.schemas.find((schema) => schema.name === "OperationStatus")?.type).toEqual({
      kind: "string",
      enum: ["pending", "succeeded"],
    });
    expect(model.schemas.find((schema) => schema.name === "RiskRating")?.type).toEqual({
      kind: "string",
      enum: ["high", "low", "medium"],
    });
    expect(model.schemas.find((schema) => schema.name === "MemoRecommendation")?.type).toEqual({
      kind: "string",
      enum: ["approve", "decline", "review"],
    });
    expect(model.schemas.find((schema) => schema.name === "MemoStatus")?.type).toEqual({
      kind: "string",
      enum: ["completed"],
    });
    const creditMemoSchema = model.schemas.find((schema) => schema.name === "CreditMemo")?.type;
    if (creditMemoSchema?.kind !== "object") throw new Error("Expected CreditMemo object schema");
    expect(creditMemoSchema.properties).toEqual([
      { name: "applicationId", required: true, type: { kind: "string" } },
      {
        name: "generatedAt",
        required: true,
        type: { kind: "string", format: "date-time" },
      },
      { name: "id", required: true, type: { kind: "string" } },
      {
        name: "recommendation",
        required: true,
        type: { kind: "reference", name: "MemoRecommendation" },
      },
      {
        name: "status",
        required: true,
        type: { kind: "reference", name: "MemoStatus" },
      },
      { name: "summary", required: true, type: { kind: "string" } },
    ]);
    const creditPictureSchema = model.schemas.find(
      (schema) => schema.name === "CreditPicture",
    )?.type;
    if (creditPictureSchema?.kind !== "object") {
      throw new Error("Expected CreditPicture object schema");
    }
    expect(creditPictureSchema.properties).toEqual([
      { name: "annualRevenue", required: true, type: { kind: "number" } },
      { name: "applicationId", required: true, type: { kind: "string" } },
      { name: "debtServiceCoverageRatio", required: true, type: { kind: "number" } },
      { name: "ebitda", required: true, type: { kind: "number" } },
      {
        name: "riskRating",
        required: true,
        type: { kind: "reference", name: "RiskRating" },
      },
      { name: "totalDebt", required: true, type: { kind: "number" } },
    ]);
    const operationSchema = model.schemas.find((schema) => schema.name === "Operation")?.type;
    if (operationSchema?.kind !== "object") throw new Error("Expected Operation object schema");
    expect(
      operationSchema.properties.find((property) => property.name === "completionAt"),
    ).toEqual({
      name: "completionAt",
      required: true,
      type: {
        kind: "nullable",
        type: { kind: "string", format: "date-time" },
      },
    });
  });

  test("rejects unions beyond the supported nullable value form", async () => {
    const document = await goldenContract();
    const components = document.components as Record<string, Record<string, unknown>>;
    const schemas = components.schemas as Record<string, Record<string, unknown>>;
    const operation = schemas.Operation as Record<string, unknown>;
    const properties = operation.properties as Record<string, Record<string, unknown>>;
    properties.completionAt = {
      anyOf: [{ type: "string" }, { type: "integer" }],
    };

    expect(() => compileOpenApi(document)).toThrow(
      new ContractError(
        "UNSUPPORTED_SCHEMA_UNION",
        "/components/schemas/Operation/properties/completionAt/anyOf",
        "Only one value schema plus null is supported",
      ),
    );
  });

  test("rejects multipart bodies that do not contain exactly one required binary file", async () => {
    const document = await goldenContract();
    const components = document.components as Record<string, Record<string, unknown>>;
    const schemas = components.schemas as Record<string, Record<string, unknown>>;
    const upload = schemas.DocumentUploadRequest as Record<string, unknown>;
    upload.required = [];

    expect(() => compileOpenApi(document)).toThrow(
      new ContractError(
        "INVALID_MULTIPART_REQUEST",
        "/paths/~1api~1v1~1applications~1{id}~1documents/post/requestBody/content/multipart~1form-data/schema",
        "Expected exactly one required binary field named file",
        "uploadDocument",
      ),
    );
  });

  test("rejects generator-unsafe operation identifiers with operation context", async () => {
    const document = await goldenContract();
    const paths = document.paths as Record<string, Record<string, Record<string, unknown>>>;
    paths["/api/v1/applications"]!.post!.operationId = "create-application";

    expect(analyzeOpenApiCompatibility(document).diagnostics).toContainEqual(
      expect.objectContaining({
        code: "INVALID_OPERATION_ID",
        pointer: "/paths/~1api~1v1~1applications/post/operationId",
        operationId: "create-application",
      }),
    );
    expect(() => compileOpenApi(document)).toThrow(
      new ContractError(
        "INVALID_OPERATION_ID",
        "/paths/~1api~1v1~1applications/post/operationId",
        "operationId must be lower camel case for generated consumer surfaces",
        "create-application",
      ),
    );
  });

  test("includes an available operation identifier on ordinary compiler failures", async () => {
    const document = await goldenContract();
    const paths = document.paths as Record<string, Record<string, Record<string, unknown>>>;
    paths["/api/v1/applications"]!.post!.security = [];

    try {
      compileOpenApi(document);
      throw new Error("Expected compilation to fail");
    } catch (error) {
      expect(error).toMatchObject({
        code: "AMBIGUOUS_AUTH",
        pointer: "/paths/~1api~1v1~1applications/post/security",
        operationId: "createApplication",
      });
    }
  });

  test("rejects distinct operation identifiers that collide on generated surfaces", async () => {
    const document = await goldenContract();
    const paths = document.paths as Record<string, Record<string, Record<string, unknown>>>;
    paths["/api/v1/applications"]!.post!.operationId = "getURL";
    paths["/api/v1/applications/{id}"]!.get!.operationId = "getUrl";

    const compatibility = analyzeOpenApiCompatibility(document);
    expect(
      compatibility.diagnostics
        .filter((diagnostic) => diagnostic.code === "DUPLICATE_GENERATED_OPERATION_NAME")
        .map((diagnostic) => diagnostic.operationId)
        .sort(),
    ).toEqual(["getURL", "getUrl"]);
    expect(() => compileOpenApi(document)).toThrow(
      new ContractError(
        "DUPLICATE_GENERATED_OPERATION_NAME",
        "/paths/~1api~1v1~1applications~1{id}/get/operationId",
        "Generated surface collision with CLI command get-url from getURL and MCP tool get_url from getURL",
        "getUrl",
      ),
    );
  });

  test("escapes slashes and tildes in compiler JSON pointers", async () => {
    const document = await goldenContract();
    const paths = document.paths as Record<string, Record<string, Record<string, unknown>>>;
    const operation = paths["/api/v1/applications"]!;
    delete paths["/api/v1/applications"];
    paths["/api/v1/applications~archive"] = operation;
    operation.post!.security = [];

    expect(analyzeOpenApiCompatibility(document).diagnostics).toContainEqual(
      expect.objectContaining({
        code: "AMBIGUOUS_AUTHENTICATION",
        pointer: "/paths/~1api~1v1~1applications~0archive/post/security",
        operationId: "createApplication",
      }),
    );
    try {
      compileOpenApi(document);
      throw new Error("Expected compilation to fail");
    } catch (error) {
      expect(error).toMatchObject({
        code: "AMBIGUOUS_AUTH",
        pointer: "/paths/~1api~1v1~1applications~0archive/post/security",
        operationId: "createApplication",
      });
    }
  });

  test("compiles every supported success data shape that compatibility accepts", async () => {
    const cases = [
      [{ type: "string" }, { kind: "string" }, "Promise<string>"],
      [
        { type: "array", items: { type: "integer" } },
        { kind: "array", items: { kind: "integer" } },
        "Promise<ReadonlyArray<number>>",
      ],
      [
        {
          type: "object",
          properties: { score: { type: "number" } },
          required: ["score"],
          additionalProperties: false,
        },
        {
          kind: "object",
          properties: [{ name: "score", required: true, type: { kind: "number" } }],
          additionalProperties: false,
        },
        'Promise<{ "score": number }>',
      ],
    ] as const;

    for (const [dataSchema, expectedType, generatedReturn] of cases) {
      const document = await goldenContract();
      const components = document.components as Record<string, Record<string, unknown>>;
      const schemas = components.schemas as Record<string, Record<string, unknown>>;
      const envelope = schemas.ApplicationEnvelope as Record<string, unknown>;
      const properties = envelope.properties as Record<string, unknown>;
      properties.data = structuredClone(dataSchema);

      expect(analyzeOpenApiCompatibility(document).diagnostics).toEqual([]);
      const model = compileOpenApi(document);
      expect(
        model.operations.find((operation) => operation.operationId === "createApplication")?.success
          .data,
      ).toEqual(expectedType);
      const sdk = generateArtifacts(model).get("packages/sdk/src/generated.ts");
      expect(sdk).toBeDefined();
      expect(sdk).toContain(generatedReturn);
      expect(generatedReturn).not.toContain("any");
      expect(generatedReturn).not.toContain("unknown");
    }
  });

  test("renders enum and nullable-object arrays as type-checked generic types", async () => {
    const document = await goldenContract();
    const components = document.components as Record<string, Record<string, unknown>>;
    const schemas = components.schemas as Record<string, Record<string, unknown>>;
    const envelope = schemas.ApplicationEnvelope as Record<string, unknown>;
    const properties = envelope.properties as Record<string, unknown>;
    properties.data = {
      type: "array",
      items: { type: "string", enum: ["draft", "complete"] },
    };
    schemas.NullableObjectList = {
      type: "array",
      items: {
        anyOf: [
          {
            type: "object",
            properties: { score: { type: "number" } },
            required: ["score"],
            additionalProperties: false,
          },
          { type: "null" },
        ],
      },
    };

    expect(analyzeOpenApiCompatibility(document).diagnostics).toEqual([]);
    const model = compileOpenApi(document);
    expect(
      model.operations.find((operation) => operation.operationId === "createApplication")?.success
        .data,
    ).toEqual({
      kind: "array",
      items: { kind: "string", enum: ["complete", "draft"] },
    });
    expect(model.schemas.find((schema) => schema.name === "NullableObjectList")?.type).toEqual({
      kind: "array",
      items: {
        kind: "nullable",
        type: {
          kind: "object",
          additionalProperties: false,
          properties: [{ name: "score", required: true, type: { kind: "number" } }],
        },
      },
    });

    const sdk = generateArtifacts(model).get("packages/sdk/src/generated.ts");
    expect(sdk).toBeDefined();
    if (sdk === undefined) throw new Error("Expected generated SDK artifact");
    expect(sdk).toContain('Promise<ReadonlyArray<"complete" | "draft">>');
    expect(sdk).toContain(
      'export type NullableObjectList = ReadonlyArray<{ "score": number } | null>;',
    );
    expect(typeScriptDiagnostics(sdk)).toEqual([]);
  });

  test("uses the same schema diagnostics for compatibility and compilation", async () => {
    const document = await goldenContract();
    const components = document.components as Record<string, Record<string, unknown>>;
    const schemas = components.schemas as Record<string, Record<string, unknown>>;
    const application = schemas.Application as Record<string, unknown>;
    const properties = application.properties as Record<string, Record<string, unknown>>;
    properties.borrowerName!.minLength = -1;

    const report = analyzeOpenApiCompatibility(document);
    expect(report.diagnostics).toContainEqual(
      expect.objectContaining({
        code: "INVALID_SCHEMA",
        pointer: "/components/schemas/Application/properties/borrowerName/minLength",
        operationId: "createApplication",
      }),
    );
    try {
      compileOpenApi(document);
      throw new Error("Expected compilation to fail");
    } catch (error) {
      expect(error).toMatchObject({
        code: "INVALID_SCHEMA",
        pointer: "/components/schemas/Application/properties/borrowerName/minLength",
        reason: "Expected a non-negative integer",
        operationId: "createApplication",
      });
    }
  });

  test("rejects schema reference cycles during compilation", async () => {
    const document = await goldenContract();
    const components = document.components as Record<string, Record<string, unknown>>;
    const schemas = components.schemas as Record<string, Record<string, unknown>>;
    schemas.Application = { $ref: "#/components/schemas/Application" };

    expect(() => compileOpenApi(document)).toThrow(
      new ContractError(
        "CYCLIC_REFERENCE",
        "/components/schemas/Application/$ref",
        "Reference cycle reaches #/components/schemas/Application",
        "createApplication",
      ),
    );
  });

  test("generates byte-identical headed artifacts", async () => {
    const model = compileOpenApi(await goldenContract());
    const first = generateArtifacts(model);
    const second = generateArtifacts(model);

    expect([...first]).toEqual([...second]);
    for (const [path, contents] of first) {
      expect(path).not.toContain("\\");
      expect(contents).toContain(
        "Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit.",
      );
      expect(contents.endsWith("\n")).toBe(true);
    }
    expect([...first.keys()]).toEqual([
      "packages/sdk/src/generated.ts",
      "packages/cli/src/generated.ts",
      "packages/mcp/src/generated.ts",
      "generated/reference/operations.md",
      "generated/reference/sdk.md",
      "generated/reference/cli.md",
      "generated/reference/mcp.md",
    ]);
    for (const path of [
      "generated/reference/operations.md",
      "generated/reference/sdk.md",
      "generated/reference/cli.md",
      "generated/reference/mcp.md",
    ]) {
      const reference = first.get(path);
      expect(reference).toBeDefined();
      for (const operation of model.operations) {
        const surfaceName =
          path.endsWith("sdk.md")
            ? operation.sdkMethod
            : path.endsWith("cli.md")
              ? operation.cliCommand
              : path.endsWith("mcp.md")
                ? operation.mcpTool
                : operation.operationId;
        expect(reference).toContain(surfaceName);
      }
    }
    expect(first.get("generated/reference/operations.md")).toContain("## Component schemas");
    expect(first.get("generated/reference/operations.md")).toContain("`KitaBearer` HTTP bearer");
    expect(first.get("generated/reference/sdk.md")).toContain("options?: RequestOptions");
    expect(first.get("generated/reference/sdk.md")).toContain("throws `UnderwriterError`");
    expect(first.get("generated/reference/cli.md")).toContain("`KITA_API_KEY`");
    expect(first.get("generated/reference/cli.md")).toContain("standard input");
    expect(first.get("generated/reference/cli.md")).toContain("standard error and exit nonzero");
    expect(first.get("generated/reference/mcp.md")).toContain("local stdio transport only");
    expect(first.get("generated/reference/mcp.md")).toContain("canonical padded base64");
    expect(first.get("generated/reference/mcp.md")).toContain("`structuredContent`");
  });

  test("rejects unresolved references with an exact contract location", async () => {
    const document = await goldenContract();
    const components = document.components as Record<string, Record<string, unknown>>;
    const schemas = components.schemas as Record<string, Record<string, unknown>>;
    const envelope = schemas.ApplicationEnvelope as Record<string, unknown>;
    const properties = envelope.properties as Record<string, Record<string, unknown>>;
    properties.data = { $ref: "#/components/schemas/MissingApplication" };

    try {
      compileOpenApi(document);
      throw new Error("Expected compilation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ContractError);
      expect(error).toMatchObject({
        code: "UNRESOLVED_REFERENCE",
        pointer: "/components/schemas/ApplicationEnvelope/properties/data/$ref",
        operationId: "createApplication",
      });
    }
  });
});

describe("compatibility diagnostics", () => {
  const cases = [
    ["unsupported constructs", compatibilityFixtures.unsupportedConstruct, "unsupported_construct", "UNSUPPORTED_PARAMETER_LOCATION"],
    ["invalid supported constructs", compatibilityFixtures.invalidSupportedConstruct, "invalid_supported_construct", "AMBIGUOUS_AUTHENTICATION"],
    ["unresolved references", compatibilityFixtures.unresolvedReference, "unresolved_reference", "UNRESOLVED_REFERENCE"],
    ["missing semantic operation identifiers", compatibilityFixtures.missingSemanticOperationIdentifier, "missing_semantic_operation_identifier", "MISSING_OPERATION_ID"],
    ["invalid success envelopes", compatibilityFixtures.invalidSuccessEnvelope, "invalid_success_envelope", "INVALID_SUCCESS_ENVELOPE"],
    ["ambiguous responses", compatibilityFixtures.ambiguousResponse, "ambiguous_response", "AMBIGUOUS_SUCCESS_RESPONSE"],
  ] as const;

  for (const [name, fixture, category, code] of cases) {
    test(`reports ${name} independently`, () => {
      const report = analyzeOpenApiCompatibility(fixture());

      expect(report.summary).toEqual({
        operationCount: 1,
        compatibleOperationCount: 0,
        rejectedOperationCount: 1,
        diagnosticCount: 1,
      });
      expect(report.diagnostics).toHaveLength(1);
      expect(report.diagnostics[0]).toMatchObject({ category, code });
      expect(report.diagnostics[0]?.id).toContain(code);
      expect(report.diagnostics[0]?.reason.length).toBeGreaterThan(0);
      expect(report.diagnostics[0]?.pointer.startsWith("/")).toBe(true);
      if (code === "MISSING_OPERATION_ID") {
        expect(report.diagnostics[0]?.operationId).toBeUndefined();
      } else {
        expect(report.diagnostics[0]?.operationId).toBe("getWidget");
      }
    });
  }

  test("renders byte-identical JSON and Markdown on repeated runs", () => {
    const first = analyzeOpenApiCompatibility(compatibilityFixtures.unsupportedConstruct());
    const second = analyzeOpenApiCompatibility(compatibilityFixtures.unsupportedConstruct());

    expect(renderCompatibilityJson(first)).toBe(renderCompatibilityJson(second));
    expect(renderCompatibilityMarkdown(first)).toBe(renderCompatibilityMarkdown(second));
  });

  test("records source identity and compiler version in both compatibility formats", () => {
    const report = analyzeOpenApiCompatibility(
      compatibilityFixtures.unsupportedConstruct(),
      "fixtures/compatibility.openapi.json",
    );

    expect(report.metadata).toEqual({
      sourceContract: "fixtures/compatibility.openapi.json",
      compilerVersion: "0.0.0",
    });
    expect(renderCompatibilityJson(report)).toContain(
      '"sourceContract": "fixtures/compatibility.openapi.json"',
    );
    expect(renderCompatibilityMarkdown(report).startsWith(
      "<!-- Generated from fixtures/compatibility.openapi.json by @kita-lab/compiler v0.0.0. Do not edit. -->",
    )).toBe(true);
  });

  test("reports every reconstructed operation deterministically", async () => {
    const document = await reconstructedContract();
    const first = analyzeOpenApiCompatibility(document);
    const second = analyzeOpenApiCompatibility(document);

    expect(first.summary.operationCount).toBe(152);
    expect(first.summary.compatibleOperationCount).toBe(0);
    expect(first.summary.rejectedOperationCount).toBe(152);
    expect(first.summary.diagnosticCount).toBeGreaterThan(152);
    expect(first.operations.every((operation) => !operation.compatible)).toBe(true);
    expect(
      first.diagnostics.every(
        (diagnostic) =>
          diagnostic.id.length > 0 &&
          diagnostic.code.length > 0 &&
          diagnostic.reason.length > 0 &&
          diagnostic.pointer.startsWith("/") &&
          diagnostic.operationId !== undefined,
      ),
    ).toBe(true);
    expect(renderCompatibilityJson(first)).toBe(renderCompatibilityJson(second));
    expect(renderCompatibilityMarkdown(first)).toBe(renderCompatibilityMarkdown(second));
  });
});
