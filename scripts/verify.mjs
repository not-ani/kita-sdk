#!/usr/bin/env node

import { spawnSync } from "node:child_process";

const steps = [
  ["Install frozen Bun dependencies", "bun", ["--no-env-file", "install", "--frozen-lockfile"]],
  ["Install frozen Python dependencies", "uv", ["sync", "--project", "mock", "--frozen"]],
  ["Test the FastAPI HTTP contract", "uv", ["run", "--no-env-file", "--project", "mock", "--frozen", "pytest", "mock/tests", "-q"]],
  ["Check exported OpenAPI", "uv", ["run", "--no-env-file", "--project", "mock", "--frozen", "python", "mock/export_openapi.py", "--check"]],
  ["Check generated artifacts", "bun", ["--no-env-file", "packages/compiler/src/generate.ts", "--check"]],
  ["Build generated packages", "node", ["node_modules/typescript/bin/tsc", "--build", "--pretty", "false"]],
  ["Type-check SDK misuse tests", "node", ["node_modules/typescript/bin/tsc", "--project", "packages/sdk/tsconfig.type-tests.json", "--pretty", "false"]],
  ["Type-check built package exports", "node", ["node_modules/typescript/bin/tsc", "--project", "tests/package-consumer/tsconfig.json", "--pretty", "false"]],
  ["Type-check handwritten examples", "node", ["node_modules/typescript/bin/tsc", "--project", "examples/tsconfig.json", "--pretty", "false"]],
  ["Test the compiler", "bun", ["--no-env-file", "test", "packages/compiler/test"]],
  ["Test the SDK runtime", "bun", ["--no-env-file", "test", "packages/sdk/test"]],
  ["Test SDK, CLI, and MCP against the mock", "bun", ["--no-env-file", "test", "tests/tracer.e2e.test.ts"]],
];

function verificationEnvironment() {
  const environment = {};
  for (const name of Object.keys(process.env)) {
    if (/^KITA(?:_|$)/i.test(name) || /(?:^|_)ENV_FILE$/i.test(name) || /^DOTENV/i.test(name)) {
      continue;
    }
    const value = process.env[name];
    if (value !== undefined) environment[name] = value;
  }
  return environment;
}

const environment = verificationEnvironment();

for (const [label, command, arguments_] of steps) {
  process.stdout.write(`\n==> ${label}\n`);
  const result = spawnSync(command, arguments_, {
    cwd: process.cwd(),
    env: environment,
    stdio: "inherit",
  });
  if (result.error !== undefined) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
