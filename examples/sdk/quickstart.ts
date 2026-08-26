import { createUnderwriter } from "./config.js";

const client = createUnderwriter();
const application = await client.createApplication(
  { borrowerName: "Northstar Coffee" },
  { signal: AbortSignal.timeout(5_000) },
);

process.stdout.write(`${JSON.stringify(application, null, 2)}\n`);
