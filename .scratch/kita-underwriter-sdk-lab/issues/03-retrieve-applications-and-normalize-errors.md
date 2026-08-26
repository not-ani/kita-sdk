# 03: Retrieve applications and normalize HTTP errors

**What to build:** Let callers retrieve previously created applications through every generated adapter and receive one predictable SDK error when the server rejects a request. The slice proves that successful reads, missing resources, cancellation, and transport failures preserve the agreed ownership line.

**Blocked by:** 02: Generate the create-application tracer bullet.

**Status:** ready-for-agent

- [ ] FastAPI retrieves an existing application by identifier and returns the agreed success envelope.
- [ ] Missing applications return HTTP 404 with the direct error body.
- [ ] Authentication and validation failures remain consistent with application creation.
- [ ] The exported contract contains a semantic get-application operation and concrete success and error schemas.
- [ ] The compiler generates a flat SDK retrieval method with a positional application identifier and optional request options.
- [ ] The generated SDK returns the unwrapped application and converts non-success HTTP responses into one `UnderwriterError` containing status and parsed body.
- [ ] Injected `fetch` and `AbortSignal` are observable through the public SDK interface.
- [ ] Native network and abort errors remain native rather than being converted into `UnderwriterError`.
- [ ] Generated CLI and MCP retrieval interfaces return the same application value and represent missing-resource failures consistently.
- [ ] Compile-time tests accept valid application calls and reject invalid identifiers, bodies, and options.
- [ ] HTTP integration tests assert behavior through the public FastAPI and SDK interfaces rather than internal state.

