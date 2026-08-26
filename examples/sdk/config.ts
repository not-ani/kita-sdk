import { Underwriter } from "@kita-lab/sdk";

function requiredEnvironmentVariable(name: "KITA_API_KEY"): string {
  const value = process.env[name];
  if (value === undefined || value.length === 0) {
    throw new Error(`${name} must be set by the host process`);
  }
  return value;
}

export function createUnderwriter(
  fetchImplementation?: typeof globalThis.fetch,
): Underwriter {
  const baseUrl = process.env.KITA_API_BASE;
  return new Underwriter({
    apiKey: requiredEnvironmentVariable("KITA_API_KEY"),
    ...(baseUrl === undefined ? {} : { baseUrl }),
    ...(fetchImplementation === undefined ? {} : { fetch: fetchImplementation }),
  });
}
