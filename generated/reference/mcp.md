<!-- Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit. -->

# Generated MCP reference

The server uses local stdio transport only. Its process requires `KITA_API_KEY` and optionally reads `KITA_API_BASE`; credentials are process configuration and never appear in a tool input schema. Invalid inputs and upstream failures return MCP tool errors. The server does not poll, retry, orchestrate, or manage sessions.

## `create_application`

Creates an application for a named borrower.

Input schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "borrowerName": {
      "type": "string",
      "minLength": 1
    }
  },
  "required": [
    "borrowerName"
  ]
}
```

- Result: unwrapped `Application` in `structuredContent` (also mirrored as JSON text).

## `get_application`

Retrieves an application by identifier.

Input schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "id": {
      "type": "string",
      "minLength": 1
    }
  },
  "required": [
    "id"
  ]
}
```

- Result: unwrapped `Application` in `structuredContent` (also mirrored as JSON text).

## `start_assessment`

Starts a durable assessment for an application with an uploaded document.

Input schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "id": {
      "type": "string",
      "minLength": 1
    }
  },
  "required": [
    "id"
  ]
}
```

- Result: unwrapped `Operation` in `structuredContent` (also mirrored as JSON text).

## `get_credit_picture`

Retrieves the deterministic credit picture after assessment succeeds.

Input schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "id": {
      "type": "string",
      "minLength": 1
    }
  },
  "required": [
    "id"
  ]
}
```

- Result: unwrapped `CreditPicture` in `structuredContent` (also mirrored as JSON text).

## `upload_document`

Attaches one financial document to an existing application.

Input schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "id": {
      "type": "string"
    },
    "file": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "filename": {
          "type": "string",
          "minLength": 1
        },
        "contentType": {
          "type": "string",
          "minLength": 1
        },
        "base64": {
          "type": "string",
          "pattern": "^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$"
        }
      },
      "required": [
        "filename",
        "contentType",
        "base64"
      ]
    }
  },
  "required": [
    "id",
    "file"
  ]
}
```

- Result: unwrapped `Document` in `structuredContent` (also mirrored as JSON text).
- Binary input: `file.base64` is the canonical padded base64 representation; `file.filename` and `file.contentType` are required.

## `get_memo`

Retrieves the deterministic credit memo after generation succeeds.

Input schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "id": {
      "type": "string",
      "minLength": 1
    }
  },
  "required": [
    "id"
  ]
}
```

- Result: unwrapped `CreditMemo` in `structuredContent` (also mirrored as JSON text).

## `generate_memo`

Starts durable memo generation after the credit picture is ready.

Input schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "id": {
      "type": "string",
      "minLength": 1
    }
  },
  "required": [
    "id"
  ]
}
```

- Result: unwrapped `Operation` in `structuredContent` (also mirrored as JSON text).

## `get_operation`

Retrieves the current state of a durable operation.

Input schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "id": {
      "type": "string",
      "minLength": 1
    }
  },
  "required": [
    "id"
  ]
}
```

- Result: unwrapped `Operation` in `structuredContent` (also mirrored as JSON text).
