<!-- Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit. -->

# Generated operation reference

These HTTP facts and schemas are projected from the normalized operation model. Every operation requires the `KitaBearer` HTTP bearer scheme. JSON successes use the named `{ data }` envelope; errors use the direct `ErrorResponse` shape.

## `createApplication`

Creates an application for a named borrower.

| Fact | Contract value |
| --- | --- |
| HTTP | `POST /api/v1/applications` |
| Tag | `Applications` |
| Authentication | `KitaBearer` HTTP bearer |
| Path inputs | None |
| Request | `application/json` as `ApplicationCreateRequest` |
| Success | `201` `ApplicationEnvelope`; consumer result `Application` |
| Errors | `401 ErrorResponse`, `422 ErrorResponse` |

## `getApplication`

Retrieves an application by identifier.

| Fact | Contract value |
| --- | --- |
| HTTP | `GET /api/v1/applications/{id}` |
| Tag | `Applications` |
| Authentication | `KitaBearer` HTTP bearer |
| Path inputs | `id: string` (required) |
| Request | No body |
| Success | `200` `ApplicationEnvelope`; consumer result `Application` |
| Errors | `401 ErrorResponse`, `404 ErrorResponse`, `422 ErrorResponse` |

## `startAssessment`

Starts a durable assessment for an application with an uploaded document.

| Fact | Contract value |
| --- | --- |
| HTTP | `POST /api/v1/applications/{id}/assessment/run` |
| Tag | `Assessments` |
| Authentication | `KitaBearer` HTTP bearer |
| Path inputs | `id: string` (required) |
| Request | No body |
| Success | `202` `OperationEnvelope`; consumer result `Operation` |
| Errors | `401 ErrorResponse`, `404 ErrorResponse`, `409 ErrorResponse`, `422 ErrorResponse` |

## `getCreditPicture`

Retrieves the deterministic credit picture after assessment succeeds.

| Fact | Contract value |
| --- | --- |
| HTTP | `GET /api/v1/applications/{id}/credit` |
| Tag | `Assessments` |
| Authentication | `KitaBearer` HTTP bearer |
| Path inputs | `id: string` (required) |
| Request | No body |
| Success | `200` `CreditPictureEnvelope`; consumer result `CreditPicture` |
| Errors | `401 ErrorResponse`, `404 ErrorResponse`, `409 ErrorResponse`, `422 ErrorResponse` |

## `uploadDocument`

Attaches one financial document to an existing application.

| Fact | Contract value |
| --- | --- |
| HTTP | `POST /api/v1/applications/{id}/documents` |
| Tag | `Documents` |
| Authentication | `KitaBearer` HTTP bearer |
| Path inputs | `id: string` (required) |
| Request | `multipart/form-data` as `DocumentUploadRequest` |
| Success | `201` `DocumentEnvelope`; consumer result `Document` |
| Errors | `401 ErrorResponse`, `404 ErrorResponse`, `422 ErrorResponse` |

## `getMemo`

Retrieves the deterministic credit memo after generation succeeds.

| Fact | Contract value |
| --- | --- |
| HTTP | `GET /api/v1/applications/{id}/memo` |
| Tag | `Memos` |
| Authentication | `KitaBearer` HTTP bearer |
| Path inputs | `id: string` (required) |
| Request | No body |
| Success | `200` `CreditMemoEnvelope`; consumer result `CreditMemo` |
| Errors | `401 ErrorResponse`, `404 ErrorResponse`, `409 ErrorResponse`, `422 ErrorResponse` |

## `generateMemo`

Starts durable memo generation after the credit picture is ready.

| Fact | Contract value |
| --- | --- |
| HTTP | `POST /api/v1/applications/{id}/memo/generate` |
| Tag | `Memos` |
| Authentication | `KitaBearer` HTTP bearer |
| Path inputs | `id: string` (required) |
| Request | No body |
| Success | `202` `OperationEnvelope`; consumer result `Operation` |
| Errors | `401 ErrorResponse`, `404 ErrorResponse`, `409 ErrorResponse`, `422 ErrorResponse` |

## `getOperation`

Retrieves the current state of a durable operation.

| Fact | Contract value |
| --- | --- |
| HTTP | `GET /api/v1/operations/{id}` |
| Tag | `Operations` |
| Authentication | `KitaBearer` HTTP bearer |
| Path inputs | `id: string` (required) |
| Request | No body |
| Success | `200` `OperationEnvelope`; consumer result `Operation` |
| Errors | `401 ErrorResponse`, `404 ErrorResponse`, `422 ErrorResponse` |

## Component schemas

### `Application`

Consumer type:

```ts
interface Application { "borrowerName": string; "createdAt": string; "id": string; "status": ApplicationStatus }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "borrowerName": {
      "type": "string"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    },
    "id": {
      "type": "string"
    },
    "status": {
      "type": "string",
      "enum": [
        "created"
      ]
    }
  },
  "required": [
    "borrowerName",
    "createdAt",
    "id",
    "status"
  ]
}
```

### `ApplicationCreateRequest`

Consumer type:

```ts
interface ApplicationCreateRequest { "borrowerName": string }
```

Normalized JSON Schema:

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

### `ApplicationEnvelope`

Consumer type:

```ts
interface ApplicationEnvelope { "data": Application }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "data": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "borrowerName": {
          "type": "string"
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        },
        "id": {
          "type": "string"
        },
        "status": {
          "type": "string",
          "enum": [
            "created"
          ]
        }
      },
      "required": [
        "borrowerName",
        "createdAt",
        "id",
        "status"
      ]
    }
  },
  "required": [
    "data"
  ]
}
```

### `ApplicationStatus`

Consumer type:

```ts
type ApplicationStatus = "created"
```

Normalized JSON Schema:

```json
{
  "type": "string",
  "enum": [
    "created"
  ]
}
```

### `CreditMemo`

Consumer type:

```ts
interface CreditMemo { "applicationId": string; "generatedAt": string; "id": string; "recommendation": MemoRecommendation; "status": MemoStatus; "summary": string }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "applicationId": {
      "type": "string"
    },
    "generatedAt": {
      "type": "string",
      "format": "date-time"
    },
    "id": {
      "type": "string"
    },
    "recommendation": {
      "type": "string",
      "enum": [
        "approve",
        "decline",
        "review"
      ]
    },
    "status": {
      "type": "string",
      "enum": [
        "completed"
      ]
    },
    "summary": {
      "type": "string"
    }
  },
  "required": [
    "applicationId",
    "generatedAt",
    "id",
    "recommendation",
    "status",
    "summary"
  ]
}
```

### `CreditMemoEnvelope`

Consumer type:

```ts
interface CreditMemoEnvelope { "data": CreditMemo }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "data": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "applicationId": {
          "type": "string"
        },
        "generatedAt": {
          "type": "string",
          "format": "date-time"
        },
        "id": {
          "type": "string"
        },
        "recommendation": {
          "type": "string",
          "enum": [
            "approve",
            "decline",
            "review"
          ]
        },
        "status": {
          "type": "string",
          "enum": [
            "completed"
          ]
        },
        "summary": {
          "type": "string"
        }
      },
      "required": [
        "applicationId",
        "generatedAt",
        "id",
        "recommendation",
        "status",
        "summary"
      ]
    }
  },
  "required": [
    "data"
  ]
}
```

### `CreditPicture`

Consumer type:

```ts
interface CreditPicture { "annualRevenue": number; "applicationId": string; "debtServiceCoverageRatio": number; "ebitda": number; "riskRating": RiskRating; "totalDebt": number }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "annualRevenue": {
      "type": "number"
    },
    "applicationId": {
      "type": "string"
    },
    "debtServiceCoverageRatio": {
      "type": "number"
    },
    "ebitda": {
      "type": "number"
    },
    "riskRating": {
      "type": "string",
      "enum": [
        "high",
        "low",
        "medium"
      ]
    },
    "totalDebt": {
      "type": "number"
    }
  },
  "required": [
    "annualRevenue",
    "applicationId",
    "debtServiceCoverageRatio",
    "ebitda",
    "riskRating",
    "totalDebt"
  ]
}
```

### `CreditPictureEnvelope`

Consumer type:

```ts
interface CreditPictureEnvelope { "data": CreditPicture }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "data": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "annualRevenue": {
          "type": "number"
        },
        "applicationId": {
          "type": "string"
        },
        "debtServiceCoverageRatio": {
          "type": "number"
        },
        "ebitda": {
          "type": "number"
        },
        "riskRating": {
          "type": "string",
          "enum": [
            "high",
            "low",
            "medium"
          ]
        },
        "totalDebt": {
          "type": "number"
        }
      },
      "required": [
        "annualRevenue",
        "applicationId",
        "debtServiceCoverageRatio",
        "ebitda",
        "riskRating",
        "totalDebt"
      ]
    }
  },
  "required": [
    "data"
  ]
}
```

### `Document`

Consumer type:

```ts
interface Document { "applicationId": string; "contentType": string; "filename": string; "id": string; "status": DocumentStatus }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "applicationId": {
      "type": "string"
    },
    "contentType": {
      "type": "string"
    },
    "filename": {
      "type": "string"
    },
    "id": {
      "type": "string"
    },
    "status": {
      "type": "string",
      "enum": [
        "uploaded"
      ]
    }
  },
  "required": [
    "applicationId",
    "contentType",
    "filename",
    "id",
    "status"
  ]
}
```

### `DocumentEnvelope`

Consumer type:

```ts
interface DocumentEnvelope { "data": Document }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "data": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "applicationId": {
          "type": "string"
        },
        "contentType": {
          "type": "string"
        },
        "filename": {
          "type": "string"
        },
        "id": {
          "type": "string"
        },
        "status": {
          "type": "string",
          "enum": [
            "uploaded"
          ]
        }
      },
      "required": [
        "applicationId",
        "contentType",
        "filename",
        "id",
        "status"
      ]
    }
  },
  "required": [
    "data"
  ]
}
```

### `DocumentStatus`

Consumer type:

```ts
type DocumentStatus = "uploaded"
```

Normalized JSON Schema:

```json
{
  "type": "string",
  "enum": [
    "uploaded"
  ]
}
```

### `DocumentUploadRequest`

Consumer type:

```ts
interface DocumentUploadRequest { "file": Blob }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "file": {
      "type": "string",
      "format": "binary"
    }
  },
  "required": [
    "file"
  ]
}
```

### `ErrorResponse`

Consumer type:

```ts
interface ErrorResponse { "code": string; "message": string }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "code": {
      "type": "string"
    },
    "message": {
      "type": "string"
    }
  },
  "required": [
    "code",
    "message"
  ]
}
```

### `MemoRecommendation`

Consumer type:

```ts
type MemoRecommendation = "approve" | "decline" | "review"
```

Normalized JSON Schema:

```json
{
  "type": "string",
  "enum": [
    "approve",
    "decline",
    "review"
  ]
}
```

### `MemoStatus`

Consumer type:

```ts
type MemoStatus = "completed"
```

Normalized JSON Schema:

```json
{
  "type": "string",
  "enum": [
    "completed"
  ]
}
```

### `Operation`

Consumer type:

```ts
interface Operation { "applicationId": string; "completionAt": string | null; "createdAt": string; "id": string; "kind": OperationKind; "status": OperationStatus }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "applicationId": {
      "type": "string"
    },
    "completionAt": {
      "anyOf": [
        {
          "type": "string",
          "format": "date-time"
        },
        {
          "type": "null"
        }
      ]
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    },
    "id": {
      "type": "string"
    },
    "kind": {
      "type": "string",
      "enum": [
        "assessment",
        "memo"
      ]
    },
    "status": {
      "type": "string",
      "enum": [
        "pending",
        "succeeded"
      ]
    }
  },
  "required": [
    "applicationId",
    "completionAt",
    "createdAt",
    "id",
    "kind",
    "status"
  ]
}
```

### `OperationEnvelope`

Consumer type:

```ts
interface OperationEnvelope { "data": Operation }
```

Normalized JSON Schema:

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "data": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "applicationId": {
          "type": "string"
        },
        "completionAt": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ]
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        },
        "id": {
          "type": "string"
        },
        "kind": {
          "type": "string",
          "enum": [
            "assessment",
            "memo"
          ]
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "succeeded"
          ]
        }
      },
      "required": [
        "applicationId",
        "completionAt",
        "createdAt",
        "id",
        "kind",
        "status"
      ]
    }
  },
  "required": [
    "data"
  ]
}
```

### `OperationKind`

Consumer type:

```ts
type OperationKind = "assessment" | "memo"
```

Normalized JSON Schema:

```json
{
  "type": "string",
  "enum": [
    "assessment",
    "memo"
  ]
}
```

### `OperationStatus`

Consumer type:

```ts
type OperationStatus = "pending" | "succeeded"
```

Normalized JSON Schema:

```json
{
  "type": "string",
  "enum": [
    "pending",
    "succeeded"
  ]
}
```

### `RiskRating`

Consumer type:

```ts
type RiskRating = "high" | "low" | "medium"
```

Normalized JSON Schema:

```json
{
  "type": "string",
  "enum": [
    "high",
    "low",
    "medium"
  ]
}
```
