// Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit.

import { Underwriter, type ApplicationCreateRequest, type FileInput } from "@kita-lab/sdk";

export const commandDefinitions = [
  {
    "name": "create-application",
    "operationId": "createApplication",
    "description": "Creates an application for a named borrower.",
    "pathParameters": [],
    "input": "json"
  },
  {
    "name": "upload-document",
    "operationId": "uploadDocument",
    "description": "Attaches one financial document to an existing application.",
    "pathParameters": [
      "id"
    ],
    "input": "multipart"
  }
] as const;

export async function executeGeneratedCommand(
  client: Underwriter,
  commandName: string,
  positionals: readonly string[],
  input: unknown,
): Promise<unknown> {
  switch (commandName) {
    case "create-application":
      return client.createApplication(input as ApplicationCreateRequest);
    case "upload-document":
      return client.uploadDocument(positionals[0]!, input as FileInput);
    default:
      throw new Error(`Unknown command: ${commandName}`);
  }
}
