import { Underwriter, type UnderwriterOptions } from "@kita-lab/sdk";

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
  const options: UnderwriterOptions = {
    apiKey: requiredEnvironmentVariable("KITA_API_KEY"),
  };
  if (baseUrl !== undefined) options.baseUrl = baseUrl;
  if (fetchImplementation !== undefined) options.fetch = fetchImplementation;
  return new Underwriter(options);
}
