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
