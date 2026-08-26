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
  const inputIndex = arguments_.indexOf("--input");
  if (inputIndex === -1) return undefined;
  const path = arguments_[inputIndex + 1];
  if (path === undefined) throw new Error("--input requires a file path");
  if (arguments_.length !== 3) throw new Error("Unexpected command arguments");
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
    const path = inputPath(arguments_);
    if (path === undefined && arguments_.length !== 1) throw new Error("Unexpected command arguments");
    const source = path === undefined ? await readStandardInput() : await readFile(path, "utf8");
    const input: unknown = JSON.parse(source);
    const client = new Underwriter({
      apiKey,
      ...(process.env.KITA_API_BASE === undefined ? {} : { baseUrl: process.env.KITA_API_BASE }),
    });
    const result = await executeGeneratedCommand(client, command, input);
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
