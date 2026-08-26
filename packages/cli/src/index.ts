#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Underwriter, UnderwriterError, type UnderwriterOptions } from "@kita-lab/sdk";

import {
  commandDefinitions,
  executeGeneratedCommand,
  type GeneratedCommandInput,
} from "./generated.js";

async function readStandardInput(): Promise<string> {
  let contents = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) contents += chunk;
  return contents;
}

function contentType(path: string): string {
  return (
    {
      ".csv": "text/csv",
      ".json": "application/json",
      ".pdf": "application/pdf",
      ".txt": "text/plain",
    }[extname(path).toLowerCase()] ?? "application/octet-stream"
  );
}

export async function runCli(arguments_: readonly string[] = process.argv.slice(2)): Promise<number> {
  try {
    const command = arguments_[0];
    const definition = commandDefinitions.find((item) => item.name === command);
    if (command === undefined || definition === undefined) {
      throw new Error(`Expected one of: ${commandDefinitions.map((item) => item.name).join(", ")}`);
    }
    const apiKey = process.env.KITA_API_KEY;
    if (apiKey === undefined || apiKey.length === 0) {
      throw new Error("KITA_API_KEY is required");
    }
    let positionals: readonly string[];
    let input: GeneratedCommandInput;
    if (definition.input === "json") {
      const inputIndex = arguments_.indexOf("--input");
      const expectedWithoutInput = 1 + definition.pathParameters.length;
      if (inputIndex === -1) {
        if (arguments_.length !== expectedWithoutInput) throw new Error("Unexpected command arguments");
        positionals = arguments_.slice(1);
        input = JSON.parse(await readStandardInput());
      } else {
        const path = arguments_[inputIndex + 1];
        if (path === undefined) throw new Error("--input requires a file path");
        if (inputIndex !== expectedWithoutInput || arguments_.length !== expectedWithoutInput + 2) {
          throw new Error("Unexpected command arguments");
        }
        positionals = arguments_.slice(1, inputIndex);
        input = JSON.parse(await readFile(path, "utf8"));
      }
    } else if (definition.input === null) {
      const expectedArguments = 1 + definition.pathParameters.length;
      if (arguments_.length !== expectedArguments) {
        throw new Error(`Expected ${definition.pathParameters.length} positional arguments`);
      }
      positionals = arguments_.slice(1);
      input = undefined;
    } else {
      const expectedArguments = 2 + definition.pathParameters.length;
      if (arguments_.length !== expectedArguments) {
        throw new Error(`Expected ${command} <${definition.pathParameters.join("> <")}> <file-path>`);
      }
      positionals = arguments_.slice(1, -1);
      const path = arguments_.at(-1);
      if (path === undefined) throw new Error("A file path is required");
      const contents = await readFile(path);
      input = {
        data: new Blob([Uint8Array.from(contents)]),
        filename: basename(path),
        contentType: contentType(path),
      };
    }
    const options: UnderwriterOptions = { apiKey };
    if (process.env.KITA_API_BASE !== undefined) options.baseUrl = process.env.KITA_API_BASE;
    const client = new Underwriter(options);
    const result = await executeGeneratedCommand(client, command, positionals, input);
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
