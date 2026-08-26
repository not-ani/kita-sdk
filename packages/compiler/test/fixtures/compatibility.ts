type FixtureDocument = Record<string, unknown>;

function validContract(): FixtureDocument {
  return {
    openapi: "3.1.0",
    info: { title: "Compatibility fixture", version: "1.0.0" },
    paths: {
      "/widgets": {
        get: {
          operationId: "getWidget",
          description: "Gets a widget.",
          tags: ["Widgets"],
          security: [{ KitaBearer: [] }],
          responses: {
            "200": {
              description: "Widget response.",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/WidgetEnvelope" },
                },
              },
            },
            "400": {
              description: "Invalid request.",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/ErrorResponse" },
                },
              },
            },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        KitaBearer: { type: "http", scheme: "bearer" },
      },
      schemas: {
        Widget: {
          type: "object",
          properties: { id: { type: "string" } },
          required: ["id"],
          additionalProperties: false,
        },
        WidgetEnvelope: {
          type: "object",
          properties: { data: { $ref: "#/components/schemas/Widget" } },
          required: ["data"],
          additionalProperties: false,
        },
        ErrorResponse: {
          type: "object",
          properties: {
            code: { type: "string" },
            message: { type: "string" },
          },
          required: ["code", "message"],
          additionalProperties: false,
        },
      },
    },
  };
}

function operation(document: FixtureDocument): Record<string, unknown> {
  const paths = document.paths as Record<string, Record<string, Record<string, unknown>>>;
  return paths["/widgets"]!.get!;
}

function schemas(document: FixtureDocument): Record<string, Record<string, unknown>> {
  const components = document.components as Record<string, Record<string, Record<string, unknown>>>;
  return components.schemas!;
}

export const compatibilityFixtures = {
  unsupportedConstruct(): FixtureDocument {
    const document = validContract();
    operation(document).parameters = [
      { name: "X-Request-ID", in: "header", required: false, schema: { type: "string" } },
    ];
    return document;
  },
  invalidSupportedConstruct(): FixtureDocument {
    const document = validContract();
    operation(document).security = [];
    return document;
  },
  unresolvedReference(): FixtureDocument {
    const document = validContract();
    const envelope = schemas(document).WidgetEnvelope!;
    const properties = envelope.properties as Record<string, unknown>;
    properties.data = { $ref: "#/components/schemas/MissingWidget" };
    return document;
  },
  missingSemanticOperationIdentifier(): FixtureDocument {
    const document = validContract();
    delete operation(document).operationId;
    return document;
  },
  invalidSuccessEnvelope(): FixtureDocument {
    const document = validContract();
    schemas(document).WidgetEnvelope!.required = [];
    return document;
  },
  ambiguousResponse(): FixtureDocument {
    const document = validContract();
    const responses = operation(document).responses as Record<string, unknown>;
    responses["201"] = structuredClone(responses["200"]);
    return document;
  },
} as const;
