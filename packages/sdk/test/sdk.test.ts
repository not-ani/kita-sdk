import { expect, test } from "bun:test";

import { Underwriter, UnderwriterError } from "../src/index.js";

test("the public SDK owns transport translation and unwraps data", async () => {
  const signal = new AbortController().signal;
  let observed: { url: string; init?: RequestInit } | undefined;
  const fetchImplementation: typeof fetch = async (input, init) => {
    observed = { url: String(input), init };
    return Response.json(
      {
        data: {
          id: "app_generated",
          borrowerName: "Northstar Coffee",
          status: "created",
          createdAt: "2026-01-02T03:04:05Z",
        },
      },
      { status: 201 },
    );
  };
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    baseUrl: "https://mock.example/",
    fetch: fetchImplementation,
  });

  const application = await client.createApplication({ borrowerName: "Northstar Coffee" }, { signal });

  expect(application).toEqual({
    id: "app_generated",
    borrowerName: "Northstar Coffee",
    status: "created",
    createdAt: "2026-01-02T03:04:05Z",
  });
  expect(observed?.url).toBe("https://mock.example/api/v1/applications");
  expect(observed?.init?.method).toBe("POST");
  expect(observed?.init?.headers).toEqual({
    authorization: "Bearer explicit-test-key",
    "content-type": "application/json",
  });
  expect(observed?.init?.body).toBe('{"borrowerName":"Northstar Coffee"}');
  expect(observed?.init?.signal).toBe(signal);
});

test("getApplication interpolates the identifier and forwards cancellation", async () => {
  const signal = new AbortController().signal;
  let observed: { url: string; init?: RequestInit } | undefined;
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    baseUrl: "https://mock.example/",
    fetch: async (input, init) => {
      observed = { url: String(input), init };
      return Response.json({
        data: {
          id: "application/with spaces",
          borrowerName: "Northstar Coffee",
          status: "created",
          createdAt: "2026-01-02T03:04:05Z",
        },
      });
    },
  });

  await client.getApplication("application/with spaces", { signal });

  expect(observed?.url).toBe(
    "https://mock.example/api/v1/applications/application%2Fwith%20spaces",
  );
  expect(observed?.init).toEqual({
    method: "GET",
    headers: { authorization: "Bearer explicit-test-key" },
    signal,
  });
});

test("non-success responses become UnderwriterError values", async () => {
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    fetch: async () =>
      Response.json(
        { code: "not_found", message: "Application not found" },
        { status: 404 },
      ),
  });

  try {
    await client.getApplication("app_missing");
    throw new Error("Expected getApplication to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(UnderwriterError);
    expect(error).toMatchObject({
      status: 404,
      body: { code: "not_found", message: "Application not found" },
      message: "Application not found",
    });
  }
});

test("native network failures remain unchanged", async () => {
  const networkError = new TypeError("connection refused");
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    fetch: async () => {
      throw networkError;
    },
  });

  try {
    await client.getApplication("app_123");
    throw new Error("Expected getApplication to fail");
  } catch (error) {
    expect(error).toBe(networkError);
  }
});

test("native abort failures remain unchanged", async () => {
  const controller = new AbortController();
  const abortError = new DOMException("Request canceled", "AbortError");
  controller.abort(abortError);
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    fetch: async (_input, init) => {
      throw init?.signal?.reason;
    },
  });

  try {
    await client.getApplication("app_123", { signal: controller.signal });
    throw new Error("Expected getApplication to fail");
  } catch (error) {
    expect(error).toBe(abortError);
  }
});
