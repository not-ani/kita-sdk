import {
  Underwriter,
  UnderwriterError,
  type Operation,
  type UnderwriterOptions,
} from "@kita-lab/sdk";

function requiredSecret(name: "KITA_API_KEY"): string {
  const value = process.env[name];
  if (value === undefined || value.length === 0) {
    throw new Error(`${name} must be loaded by the Next.js server environment`);
  }
  return value;
}

function underwriter(): Underwriter {
  const options: UnderwriterOptions = { apiKey: requiredSecret("KITA_API_KEY") };
  if (process.env.KITA_API_BASE !== undefined) options.baseUrl = process.env.KITA_API_BASE;
  return new Underwriter(options);
}

async function waitForOperation(
  client: Underwriter,
  operation: Operation,
  signal: AbortSignal,
): Promise<Operation> {
  let current = operation;
  for (let attempt = 0; attempt < 40 && current.status === "pending"; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    current = await client.getOperation(current.id, { signal });
  }
  if (current.status !== "succeeded") throw new Error("Operation did not complete");
  return current;
}

function errorResponse(cause: unknown): Response {
  if (cause instanceof UnderwriterError) {
    return Response.json(cause.body, { status: cause.status });
  }
  if (cause instanceof Error && cause.name === "AbortError") {
    return Response.json({ code: "request_aborted", message: cause.message }, { status: 499 });
  }
  return Response.json(
    { code: "internal_error", message: "Unable to complete underwriting" },
    { status: 500 },
  );
}

// Next.js owns request lifetime, orchestration, polling policy, and error mapping.
export async function POST(request: Request): Promise<Response> {
  const signal = request.signal;
  try {
    const form = await request.formData();
    const borrowerName = form.get("borrowerName");
    const financials = form.get("financials");
    if (borrowerName === null || borrowerName instanceof File || !(financials instanceof File)) {
      return Response.json(
        { code: "invalid_request", message: "borrowerName and financials are required" },
        { status: 422 },
      );
    }

    const client = underwriter();
    const application = await client.createApplication({ borrowerName }, { signal });
    await client.uploadDocument(
      application.id,
      { data: financials, filename: financials.name, contentType: financials.type },
      { signal },
    );
    await waitForOperation(client, await client.startAssessment(application.id, { signal }), signal);
    const creditPicture = await client.getCreditPicture(application.id, { signal });
    await waitForOperation(client, await client.generateMemo(application.id, { signal }), signal);
    const memo = await client.getMemo(application.id, { signal });

    return Response.json({ application, creditPicture, memo }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
