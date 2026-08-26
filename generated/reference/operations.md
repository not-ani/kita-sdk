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
