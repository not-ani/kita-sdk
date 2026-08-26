<!-- Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit. -->

# Generated operation reference

All surfaces below are projections of the same normalized operation model.

## `createApplication`

Creates an application for a named borrower.

| Surface | Generated interface |
| --- | --- |
| HTTP | `POST /api/v1/applications` → `201` |
| SDK | `underwriter.createApplication(input)` |
| CLI | `kita-underwriter create-application [--input <path>]` |
| MCP | `create_application` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: `application/json`.
- Consumer result: unwrapped `Application`.
- Declared errors: `401`, `422`.

## `getApplication`

Retrieves an application by identifier.

| Surface | Generated interface |
| --- | --- |
| HTTP | `GET /api/v1/applications/{id}` → `200` |
| SDK | `underwriter.getApplication(id)` |
| CLI | `kita-underwriter get-application <id>` |
| MCP | `get_application` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: none.
- Consumer result: unwrapped `Application`.
- Declared errors: `401`, `404`, `422`.

## `startAssessment`

Starts a durable assessment for an application with an uploaded document.

| Surface | Generated interface |
| --- | --- |
| HTTP | `POST /api/v1/applications/{id}/assessment/run` → `202` |
| SDK | `underwriter.startAssessment(id)` |
| CLI | `kita-underwriter start-assessment <id>` |
| MCP | `start_assessment` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: none.
- Consumer result: unwrapped `Operation`.
- Declared errors: `401`, `404`, `409`, `422`.

## `getCreditPicture`

Retrieves the deterministic credit picture after assessment succeeds.

| Surface | Generated interface |
| --- | --- |
| HTTP | `GET /api/v1/applications/{id}/credit` → `200` |
| SDK | `underwriter.getCreditPicture(id)` |
| CLI | `kita-underwriter get-credit-picture <id>` |
| MCP | `get_credit_picture` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: none.
- Consumer result: unwrapped `CreditPicture`.
- Declared errors: `401`, `404`, `409`, `422`.

## `uploadDocument`

Attaches one financial document to an existing application.

| Surface | Generated interface |
| --- | --- |
| HTTP | `POST /api/v1/applications/{id}/documents` → `201` |
| SDK | `underwriter.uploadDocument(id, file)` |
| CLI | `kita-underwriter upload-document <id> <file-path>` |
| MCP | `upload_document` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: `multipart/form-data`.
- SDK file value: `{ data: Blob, filename: string, contentType: string }`.
- MCP file value: `{ filename: string, contentType: string, base64: string }` using canonical padded base64.
- Consumer result: unwrapped `Document`.
- Declared errors: `401`, `404`, `422`.

## `getMemo`

Retrieves the deterministic credit memo after generation succeeds.

| Surface | Generated interface |
| --- | --- |
| HTTP | `GET /api/v1/applications/{id}/memo` → `200` |
| SDK | `underwriter.getMemo(id)` |
| CLI | `kita-underwriter get-memo <id>` |
| MCP | `get_memo` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: none.
- Consumer result: unwrapped `CreditMemo`.
- Declared errors: `401`, `404`, `409`, `422`.

## `generateMemo`

Starts durable memo generation after the credit picture is ready.

| Surface | Generated interface |
| --- | --- |
| HTTP | `POST /api/v1/applications/{id}/memo/generate` → `202` |
| SDK | `underwriter.generateMemo(id)` |
| CLI | `kita-underwriter generate-memo <id>` |
| MCP | `generate_memo` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: none.
- Consumer result: unwrapped `Operation`.
- Declared errors: `401`, `404`, `409`, `422`.

## `getOperation`

Retrieves the current state of a durable operation.

| Surface | Generated interface |
| --- | --- |
| HTTP | `GET /api/v1/operations/{id}` → `200` |
| SDK | `underwriter.getOperation(id)` |
| CLI | `kita-underwriter get-operation <id>` |
| MCP | `get_operation` |

- Authentication: HTTP bearer credential supplied by adapter configuration.
- Request media type: none.
- Consumer result: unwrapped `Operation`.
- Declared errors: `401`, `404`, `422`.
