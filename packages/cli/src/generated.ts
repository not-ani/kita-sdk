// Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit.

import { Underwriter, type ApplicationCreateRequest } from "@kita-lab/sdk";

export const commandDefinitions = [
  {
    "name": "create-application",
    "operationId": "createApplication",
    "description": "Creates an application for a named borrower.",
    "input": "JSON from --input <path> or stdin"
  }
] as const;

export async function executeGeneratedCommand(
  client: Underwriter,
  commandName: string,
  input: unknown,
): Promise<unknown> {
  switch (commandName) {
    case "create-application":
      return client.createApplication(input as ApplicationCreateRequest);
    default:
      throw new Error(`Unknown command: ${commandName}`);
  }
}
