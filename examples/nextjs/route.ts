import { Underwriter, UnderwriterError, type Operation } from "@kita-lab/sdk";

function requiredSecret(name: "KITA_API_KEY"): string {
  const value = process.env[name];
  if (value === undefined || value.length === 0) {
    throw new Error(`${name} must be loaded by the Next.js server environment`);
  }
  return value;
}

function underwriter(): Underwriter {
  return new Underwriter({
    apiKey: requiredSecret("KITA_API_KEY"),
    ...(process.env.KITA_API_BASE === undefined
      ? {}
      : { baseUrl: process.env.KITA_API_BASE }),
  });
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

function errorResponse(error: unknown): Response {
  if (error instanceof UnderwriterError) {
    return Response.json(error.body, { status: error.status });
  }
  if (error instanceof Error && error.name === "AbortError") {
    return Response.json({ code: "request_aborted", message: error.message }, { status: 499 });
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
    if (typeof borrowerName !== "string" || !(financials instanceof File)) {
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
