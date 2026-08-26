// Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit.

import { Buffer } from "node:buffer";

import { Underwriter, type ApplicationCreateRequest } from "@kita-lab/sdk";

interface McpFileInput {
  filename: string;
  contentType: string;
  base64: string;
}


export type GeneratedToolInput = ApplicationCreateRequest | { "id": string } | { "id": string; file: McpFileInput };

export const toolDefinitions = [
  {
    "name": "create_application",
    "description": "Creates an application for a named borrower.",
    "inputSchema": {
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
    },
    "outputSchema": {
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
  {
    "name": "get_application",
    "description": "Retrieves an application by identifier.",
    "inputSchema": {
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
    },
    "outputSchema": {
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
  {
    "name": "start_assessment",
    "description": "Starts a durable assessment for an application with an uploaded document.",
    "inputSchema": {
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
    },
    "outputSchema": {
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
  {
    "name": "get_credit_picture",
    "description": "Retrieves the deterministic credit picture after assessment succeeds.",
    "inputSchema": {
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
    },
    "outputSchema": {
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
  {
    "name": "upload_document",
    "description": "Attaches one financial document to an existing application.",
    "inputSchema": {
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
    },
    "outputSchema": {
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
  {
    "name": "get_memo",
    "description": "Retrieves the deterministic credit memo after generation succeeds.",
    "inputSchema": {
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
    },
    "outputSchema": {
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
  {
    "name": "generate_memo",
    "description": "Starts durable memo generation after the credit picture is ready.",
    "inputSchema": {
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
    },
    "outputSchema": {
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
  {
    "name": "get_operation",
    "description": "Retrieves the current state of a durable operation.",
    "inputSchema": {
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
    },
    "outputSchema": {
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
  }
] as const;

export async function executeGeneratedTool(
  client: Underwriter,
  toolName: string,
  input: GeneratedToolInput,
) {
  switch (toolName) {
    case "create_application":
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      return client.createApplication(input as ApplicationCreateRequest);
    case "get_application":
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      return client.getApplication((input as { "id": string })["id"]);
    case "start_assessment":
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      return client.startAssessment((input as { "id": string })["id"]);
    case "get_credit_picture":
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      return client.getCreditPicture((input as { "id": string })["id"]);
    case "upload_document": {
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      const multipartInput = input as { "id": string; file: McpFileInput };
      const bytes = Buffer.from(multipartInput.file.base64, "base64");
      if (bytes.toString("base64") !== multipartInput.file.base64) {
        throw new Error("base64 must use the canonical padded representation");
      }
      return client.uploadDocument(multipartInput.id, {
        data: new Blob([Uint8Array.from(bytes)]),
        filename: multipartInput.file.filename,
        contentType: multipartInput.file.contentType,
      });
    }
    case "get_memo":
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      return client.getMemo((input as { "id": string })["id"]);
    case "generate_memo":
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      return client.generateMemo((input as { "id": string })["id"]);
    case "get_operation":
      // SAFETY: AJV validates input against this tool's generated schema before dispatch.
      return client.getOperation((input as { "id": string })["id"]);
    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}
