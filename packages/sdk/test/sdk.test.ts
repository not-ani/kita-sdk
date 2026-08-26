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

test("the public SDK serializes one file without owning filesystem behavior", async () => {
  const bytes = new TextEncoder().encode("financial-document-bytes");
  let observed: { url: string; init?: RequestInit } | undefined;
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    baseUrl: "https://mock.example",
    fetch: async (input, init) => {
      observed = { url: String(input), init };
      return Response.json(
        {
          data: {
            id: "doc_generated",
            applicationId: "app/with space",
            filename: "statements.pdf",
            contentType: "application/pdf",
            status: "uploaded",
          },
        },
        { status: 201 },
      );
    },
  });

  const document = await client.uploadDocument("app/with space", {
    data: new Blob([bytes]),
    filename: "statements.pdf",
    contentType: "application/pdf",
  });

  expect(document.status).toBe("uploaded");
  expect(observed?.url).toBe("https://mock.example/api/v1/applications/app%2Fwith%20space/documents");
  expect(observed?.init?.headers).toEqual({ authorization: "Bearer explicit-test-key" });
  expect(observed?.init?.body).toBeInstanceOf(FormData);
  const form = observed?.init?.body as FormData;
  expect([...form.keys()]).toEqual(["file"]);
  const file = form.get("file") as Blob & { name: string };
  expect(file.name).toBe("statements.pdf");
  expect(file.type).toBe("application/pdf");
  expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);
});

test("assessment methods make exactly one request and never poll", async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  const pending = {
    id: "op_generated",
    applicationId: "app/with space",
    kind: "assessment",
    status: "pending",
    createdAt: "2026-01-02T03:04:05Z",
    completionAt: null,
  } as const;
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    baseUrl: "https://mock.example",
    fetch: async (input, init) => {
      requests.push({ url: String(input), init });
      return Response.json({
        data: String(input).includes("/operations/")
          ? { ...pending, status: "succeeded", completionAt: "2026-01-02T03:04:05.050Z" }
          : pending,
      });
    },
  });

  await expect(client.startAssessment("app/with space")).resolves.toEqual(pending);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    url: "https://mock.example/api/v1/applications/app%2Fwith%20space/assessment/run",
    init: {
      method: "POST",
      headers: { authorization: "Bearer explicit-test-key" },
    },
  });
  expect(requests[0]?.init?.body).toBeUndefined();

  await expect(client.getOperation("op/generated")).resolves.toMatchObject({ status: "succeeded" });
  expect(requests).toHaveLength(2);
  expect(requests[1]).toMatchObject({
    url: "https://mock.example/api/v1/operations/op%2Fgenerated",
    init: {
      method: "GET",
      headers: { authorization: "Bearer explicit-test-key" },
    },
  });
});

test("getCreditPicture makes one request and unwraps the typed picture", async () => {
  const requests: string[] = [];
  const picture = {
    applicationId: "app/generated",
    annualRevenue: 1_250_000,
    ebitda: 250_000,
    totalDebt: 400_000,
    debtServiceCoverageRatio: 1.75,
    riskRating: "medium",
  } as const;
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    baseUrl: "https://mock.example",
    fetch: async (input) => {
      requests.push(String(input));
      return Response.json({ data: picture });
    },
  });

  await expect(client.getCreditPicture("app/generated")).resolves.toEqual(picture);
  expect(requests).toEqual([
    "https://mock.example/api/v1/applications/app%2Fgenerated/credit",
  ]);
});

test("memo methods each make one request and never orchestrate the workflow", async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  const pending = {
    id: "op_memo",
    applicationId: "app/generated",
    kind: "memo",
    status: "pending",
    createdAt: "2026-01-02T03:04:05Z",
    completionAt: null,
  } as const;
  const memo = {
    id: "memo_generated",
    applicationId: "app/generated",
    status: "completed",
    summary: "Stable cash flow and moderate leverage require lender review.",
    recommendation: "review",
    generatedAt: "2026-01-02T03:04:05.050Z",
  } as const;
  const client = new Underwriter({
    apiKey: "explicit-test-key",
    baseUrl: "https://mock.example",
    fetch: async (input, init) => {
      requests.push({ url: String(input), init });
      return Response.json({
        data: String(input).endsWith("/memo/generate") ? pending : memo,
      });
    },
  });

  await expect(client.generateMemo("app/generated")).resolves.toEqual(pending);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    url: "https://mock.example/api/v1/applications/app%2Fgenerated/memo/generate",
    init: {
      method: "POST",
      headers: { authorization: "Bearer explicit-test-key" },
    },
  });
  expect(requests[0]?.init?.body).toBeUndefined();

  await expect(client.getMemo("app/generated")).resolves.toEqual(memo);
  expect(requests).toHaveLength(2);
  expect(requests[1]).toMatchObject({
    url: "https://mock.example/api/v1/applications/app%2Fgenerated/memo",
    init: {
      method: "GET",
      headers: { authorization: "Bearer explicit-test-key" },
    },
  });
});
