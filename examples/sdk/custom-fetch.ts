import { UnderwriterError } from "@kita-lab/sdk";

import { createUnderwriter } from "./config.js";

const applicationId = process.argv[2];
if (applicationId === undefined) {
  throw new Error("Usage: bun examples/sdk/custom-fetch.ts <application-id>");
}

const observedFetch: typeof globalThis.fetch = async (input, init) => {
  const startedAt = performance.now();
  try {
    return await globalThis.fetch(input, init);
  } finally {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    process.stderr.write(
      `${JSON.stringify({
        method: init?.method ?? "GET",
        url,
        durationMs: Math.round(performance.now() - startedAt),
      })}\n`,
    );
  }
};

const client = createUnderwriter(observedFetch);

try {
  const application = await client.getApplication(applicationId, {
    signal: AbortSignal.timeout(5_000),
  });
  process.stdout.write(`${JSON.stringify(application, null, 2)}\n`);
} catch (error) {
  if (error instanceof UnderwriterError) {
    process.stderr.write(
      `${JSON.stringify({ status: error.status, error: error.body }, null, 2)}\n`,
    );
    process.exitCode = 1;
  } else {
    throw error;
  }
}
