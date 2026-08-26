import { expect, test } from "bun:test";

import { Underwriter } from "../src/index.js";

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
