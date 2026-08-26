# Lab contract conventions

These are invented, reviewed conventions for the unofficial lab—not claims about Kita's private API. The compiler and all consumer projections extend this one model.

## Stable operation vocabulary

| HTTP operation | `operationId` | CLI | MCP |
| --- | --- | --- | --- |
| Create application | `createApplication` | `create-application` | `create_application` |
| Get application | `getApplication` | `get-application` | `get_application` |
| Upload document | `uploadDocument` | `upload-document` | `upload_document` |
| Start assessment | `startAssessment` | `start-assessment` | `start_assessment` |
| Get operation | `getOperation` | `get-operation` | `get_operation` |
| Get credit picture | `getCreditPicture` | `get-credit-picture` | `get_credit_picture` |
| Generate memo | `generateMemo` | `generate-memo` | `generate_memo` |
| Get memo | `getMemo` | `get-memo` | `get_memo` |

JSON fields are camelCase. JSON successes are exactly `{ "data": T }`; generated consumers return `T`. Errors are direct `{ "code": string, "message": string }` values. Stable codes are `unauthorized` (401), `not_found` (404), `not_ready` (409), and `invalid_request` (422).

All operations use the single `KitaBearer` HTTP bearer scheme. The mock reads `KITA_MOCK_API_KEY`; CLI and MCP processes read `KITA_API_KEY` and optional `KITA_API_BASE`; the SDK reads no environment variables.

Application status is `created`. Document status is `uploaded`. Durable operation kinds are `assessment | memo`, and their statuses are `pending | succeeded`. Risk ratings are `low | medium | high`; memo status is `completed`; recommendations are `approve | decline | review`. A mock durable operation becomes ready 50 milliseconds after creation using an injected clock boundary. The SDK never waits or polls.

Document upload uses exactly one required multipart field named `file`. The SDK boundary is `{ data: Blob, filename: string, contentType: string }`; the CLI accepts application ID and file path positionally; MCP accepts `{ filename, contentType, base64 }`. Assessment and memo starts have no request body, so their SDK methods take the application ID followed only by request options.

## Compiler subset established by the tracer bullet

The ticket 02 compiler accepts OpenAPI 3.1 JSON with closed JSON objects, arrays, scalar primitives, string enums and local component-schema references. Generated operations require a unique semantic `operationId`, description, tag, one `KitaBearer` security alternative, one required JSON body, exactly one JSON 2xx response with exactly one required `data` property, and explicit JSON error responses. Unsupported versions, open objects, missing references, ambiguous success responses, and ambiguous authentication fail with stable error codes and JSON pointers. Later slices extend this subset only when their golden operation needs another construct.

The current complete subset and compatibility diagnostic contract are specified in [Strict compiler supported subset](compiler-supported-subset.md).
