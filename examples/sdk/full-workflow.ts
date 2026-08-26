import { readFile } from "node:fs/promises";
import { basename } from "node:path";

import type { Operation } from "@kita-lab/sdk";

import { createUnderwriter } from "./config.js";

const financialsPath = process.argv[2];
if (financialsPath === undefined) {
  throw new Error("Usage: bun examples/sdk/full-workflow.ts <financials.csv>");
}

const client = createUnderwriter();
const signal = AbortSignal.timeout(10_000);

async function waitForOperation(operation: Operation): Promise<Operation> {
  let current = operation;
  for (let attempt = 0; attempt < 100 && current.status === "pending"; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    current = await client.getOperation(current.id, { signal });
  }
  if (current.status !== "succeeded") {
    throw new Error(`Operation ${current.id} did not complete`);
  }
  return current;
}

const application = await client.createApplication(
  { borrowerName: "Northstar Coffee" },
  { signal },
);
const retrievedApplication = await client.getApplication(application.id, { signal });
const financials = await readFile(financialsPath);
const document = await client.uploadDocument(
  application.id,
  {
    data: new Blob([new Uint8Array(financials)]),
    filename: basename(financialsPath),
    contentType: "text/csv",
  },
  { signal },
);

const assessment = await waitForOperation(
  await client.startAssessment(application.id, { signal }),
);
const creditPicture = await client.getCreditPicture(application.id, { signal });
const memoGeneration = await waitForOperation(
  await client.generateMemo(application.id, { signal }),
);
const memo = await client.getMemo(application.id, { signal });

process.stdout.write(
  `${JSON.stringify(
    {
      application: retrievedApplication,
      document,
      assessment,
      creditPicture,
      memoGeneration,
      memo,
    },
    null,
    2,
  )}\n`,
);
