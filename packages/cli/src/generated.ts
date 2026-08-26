// Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit.

import { Underwriter, type ApplicationCreateRequest } from "@kita-lab/sdk";

export const commandDefinitions = [
  {
    "name": "create-application",
    "operationId": "createApplication",
    "description": "Creates an application for a named borrower.",
    "positional": [],
    "input": "JSON from --input <path> or stdin"
  },
  {
    "name": "get-application",
    "operationId": "getApplication",
    "description": "Retrieves an application by identifier.",
    "positional": [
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
  input: unknown,
): Promise<unknown> {
  switch (commandName) {
    case "create-application":
      return client.createApplication(input as ApplicationCreateRequest);
    case "get-application":
      return client.getApplication(positionalArgument(positionalArguments, 0, "id"));
    default:
      throw new Error(`Unknown command: ${commandName}`);
  }
}
