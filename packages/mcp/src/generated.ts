// Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit.

import { Underwriter, type ApplicationCreateRequest } from "@kita-lab/sdk";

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
  }
] as const;

export async function executeGeneratedTool(
  client: Underwriter,
  toolName: string,
  input: unknown,
): Promise<unknown> {
  switch (toolName) {
    case "create_application":
      return client.createApplication(input as ApplicationCreateRequest);
    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}
