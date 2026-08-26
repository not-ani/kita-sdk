# Strict compiler supported subset

The Kita Underwriter SDK Lab compiler intentionally accepts a narrow OpenAPI 3.1 subset. This is the contract understood by the lab, not a claim about Kita's private API and not a promise of general OpenAPI support.

Compilation is all-or-nothing. A rejected operation produces diagnostics and no generated TypeScript. The compiler never replaces an unsupported schema with `any`, `unknown`, an open record, or an inferred relationship.

## Document and reference rules

- The document version is `3.1.x` and `info.title`, `info.version`, `paths`, `components.schemas`, and `components.securitySchemes` are present.
- References are local JSON Pointers. Schema references target `#/components/schemas/...`; response references target `#/components/responses/...`.
- External, file, and URL references are unsupported. Missing targets, wrong component kinds, invalid pointer targets, and reference cycles are rejected.
- JSON Pointer escaping follows RFC 6901: `~` is `~0` and `/` is `~1`.

## Schema rules

Accepted schemas are:

- `string`, `number`, `integer`, and `boolean` primitives;
- string enums and string `format` or non-negative `minLength` metadata;
- arrays with one supported `items` schema;
- closed objects with explicit `properties`, an explicit string `required` array, and `additionalProperties: false`;
- a local component-schema reference with no sibling keywords;
- nullable values expressed only as `anyOf` containing one supported value schema and exactly one `{ "type": "null" }` schema;
- binary upload values expressed as `{ "type": "string", "format": "binary" }`.

Open objects, array-valued `type`, heterogeneous unions, `oneOf`, `allOf`, `not`, reference siblings, and unrecognized schema keywords are unsupported. Required property names must exist in `properties`. The compiler does not infer requiredness or choose a union member.

## Operation rules

- Only `GET` and `POST` operations are generated.
- Every operation has a unique, lower-camel-case semantic `operationId` that does not collide with generated SDK runtime members or another operation's derived CLI/MCP name, a non-empty `description`, and at least one string tag.
- The accepted operation keys are `description`, `operationId`, `parameters`, `requestBody`, `responses`, `security`, `summary`, and `tags`.
- Each operation declares exactly one security alternative: `{ "KitaBearer": [] }`. `KitaBearer` is an HTTP bearer scheme.
- Only required string path parameters are accepted. Every template name is declared exactly once and no extra parameter is declared.
- Header, query, and cookie parameters are unsupported.
- A request body, when present, is required and contains exactly one media type: `application/json` or `multipart/form-data`.
- JSON request schemas use a local component-schema reference.
- Multipart request schemas use a local component-schema reference to a closed object containing exactly one required binary property named `file`.
- Operations may omit a request body. The compiler does not invent one for durable starts or other operations.

## Response rules

- Exactly one explicit `2xx` response is accepted. The compiler never chooses between successes.
- Success responses contain exactly `application/json` and reference a closed component envelope with exactly one required property named `data`.
- `data` is a supported schema and is the consumer return type. The compiler does not infer relationships between operation results and later resources.
- At least one explicit `4xx` or `5xx` JSON response is required.
- Error response schemas reference a closed component object containing exactly the required string properties `code` and `message`.
- Successful responses without JSON bodies, multiple media types, default/range response keys, and multiple `2xx` statuses are unsupported.

## Compatibility diagnostics

Compatibility analysis evaluates every operation independently so one weak component does not hide other affected operations. Results are sorted deterministically by JSON pointer, code, and operation identifier. Every diagnostic contains:

- `id`: a stable identity derived from its code, operation, and pointer;
- `code`: a stable machine-readable failure code;
- `category`: one of `unsupported_construct`, `invalid_supported_construct`, `unresolved_reference`, `missing_semantic_operation_identifier`, `invalid_success_envelope`, or `ambiguous_response`;
- `reason`: a human-readable explanation;
- `pointer`: the exact JSON Pointer associated with the finding;
- `operationId`: the source identifier when the operation supplies one.

The committed compatibility JSON is the automation interface. The Markdown report is a human projection of the same sorted findings. Both label the reconstructed source as public, unofficial, and non-authoritative.
Both formats identify the source contract and compiler version in generated metadata or their generated header.
