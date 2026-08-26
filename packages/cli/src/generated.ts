// Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit.

import { Underwriter, type ApplicationCreateRequest, type FileInput } from "@kita-lab/sdk";

export type GeneratedCommandInput = ApplicationCreateRequest | FileInput | undefined;

export const commandDefinitions = [
  {
    "name": "create-application",
    "operationId": "createApplication",
    "description": "Creates an application for a named borrower.",
    "pathParameters": [],
    "input": "json"
  },
  {
    "name": "get-application",
    "operationId": "getApplication",
    "description": "Retrieves an application by identifier.",
    "pathParameters": [
      "id"
    ],
    "input": null
  },
  {
    "name": "start-assessment",
    "operationId": "startAssessment",
    "description": "Starts a durable assessment for an application with an uploaded document.",
    "pathParameters": [
      "id"
    ],
    "input": null
  },
  {
    "name": "get-credit-picture",
    "operationId": "getCreditPicture",
    "description": "Retrieves the deterministic credit picture after assessment succeeds.",
    "pathParameters": [
      "id"
    ],
    "input": null
  },
  {
    "name": "upload-document",
    "operationId": "uploadDocument",
    "description": "Attaches one financial document to an existing application.",
    "pathParameters": [
      "id"
    ],
    "input": "multipart"
  },
  {
    "name": "get-memo",
    "operationId": "getMemo",
    "description": "Retrieves the deterministic credit memo after generation succeeds.",
    "pathParameters": [
      "id"
    ],
    "input": null
  },
  {
    "name": "generate-memo",
    "operationId": "generateMemo",
    "description": "Starts durable memo generation after the credit picture is ready.",
    "pathParameters": [
      "id"
    ],
    "input": null
  },
  {
    "name": "get-operation",
    "operationId": "getOperation",
    "description": "Retrieves the current state of a durable operation.",
    "pathParameters": [
      "id"
    ],
    "input": null
  }
] as const;

function positionalArgument(
  positionalArguments: readonly string[],
  index: number,
  name: string,
): string {
  const value = positionalArguments[index];
  if (value === undefined) throw new Error(`Missing positional argument: ${name}`);
  return value;
}

export async function executeGeneratedCommand(
  client: Underwriter,
  commandName: string,
  positionalArguments: readonly string[],
  input: GeneratedCommandInput,
) {
  switch (commandName) {
    case "create-application":
      // SAFETY: The selected generated command owns this input contract.
      return client.createApplication(input as ApplicationCreateRequest);
    case "get-application":
      return client.getApplication(positionalArgument(positionalArguments, 0, "id"));
    case "start-assessment":
      return client.startAssessment(positionalArgument(positionalArguments, 0, "id"));
    case "get-credit-picture":
      return client.getCreditPicture(positionalArgument(positionalArguments, 0, "id"));
    case "upload-document":
      // SAFETY: The selected generated command owns this input contract.
      return client.uploadDocument(positionalArgument(positionalArguments, 0, "id"), input as FileInput);
    case "get-memo":
      return client.getMemo(positionalArgument(positionalArguments, 0, "id"));
    case "generate-memo":
      return client.generateMemo(positionalArgument(positionalArguments, 0, "id"));
    case "get-operation":
      return client.getOperation(positionalArgument(positionalArguments, 0, "id"));
    default:
      throw new Error(`Unknown command: ${commandName}`);
  }
}
