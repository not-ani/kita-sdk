#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Underwriter, UnderwriterError } from "@kita-lab/sdk";

import { commandDefinitions, executeGeneratedCommand } from "./generated.js";

async function readStandardInput(): Promise<string> {
  let contents = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) contents += chunk;
  return contents;
}

function inputPath(arguments_: readonly string[]): string | undefined {
  if (arguments_.length === 0) return undefined;
  if (arguments_[0] !== "--input") throw new Error("Unexpected command arguments");
  const path = arguments_[1];
  if (path === undefined) throw new Error("--input requires a file path");
  if (arguments_.length !== 2) throw new Error("Unexpected command arguments");
  return path;
}

export async function runCli(arguments_: readonly string[] = process.argv.slice(2)): Promise<number> {
  try {
    const command = arguments_[0];
    if (command === undefined || !commandDefinitions.some((item) => item.name === command)) {
      throw new Error(`Expected one of: ${commandDefinitions.map((item) => item.name).join(", ")}`);
    }
    const apiKey = process.env.KITA_API_KEY;
    if (apiKey === undefined || apiKey.length === 0) {
      throw new Error("KITA_API_KEY is required");
    }
    const definition = commandDefinitions.find((item) => item.name === command);
    if (definition === undefined) throw new Error(`Unknown command: ${command}`);
    const commandArguments = arguments_.slice(1);
    let positionalArguments: readonly string[];
    let input: unknown;
    if (definition.input === null) {
      if (commandArguments.length !== definition.positional.length) {
        throw new Error(`Expected ${definition.positional.length} positional arguments`);
      }
      positionalArguments = commandArguments;
      input = undefined;
    } else {
      const path = inputPath(commandArguments);
      const source = path === undefined ? await readStandardInput() : await readFile(path, "utf8");
      positionalArguments = [];
      input = JSON.parse(source);
    }
    const client = new Underwriter({
      apiKey,
      ...(process.env.KITA_API_BASE === undefined ? {} : { baseUrl: process.env.KITA_API_BASE }),
    });
    const result = await executeGeneratedCommand(client, command, positionalArguments, input);
    process.stdout.write(`${JSON.stringify(result)}\n`);
    return 0;
  } catch (error) {
    const body =
      error instanceof UnderwriterError
        ? error.body
        : {
            code: "cli_error",
            message: error instanceof Error ? error.message : "Unknown CLI error",
          };
    process.stderr.write(`${JSON.stringify(body)}\n`);
    return 1;
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runCli();
}
