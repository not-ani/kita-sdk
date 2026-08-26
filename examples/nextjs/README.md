# Next.js server route example

[`route.ts`](route.ts) is a Next.js App Router route handler. It deliberately loads the secret from the server environment, constructs the SDK client explicitly, passes the request's abort signal to each one-operation SDK call, and maps upstream errors at the HTTP boundary.

The polling loop belongs to this example—not to the generated SDK. A real application can replace it with its own queue, durable job, timeout, persistence, logging, and tracing policy without fighting SDK-owned orchestration.

Place the file under an application's `app/api/underwriting/route.ts`, install `@kita-lab/sdk`, and load `KITA_API_KEY` through the deployment platform's server-side secret configuration. `KITA_API_BASE` is optional and points this lab example at the local mock.
