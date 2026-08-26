# Architecture and ownership

The compiler is the deep module in this lab. It parses the reviewed OpenAPI snapshot, rejects unsupported or ambiguous constructs, and produces one normalized model containing the operation names, schemas, paths, inputs, statuses, authentication, descriptions, and tags. Every generated surface consumes that model; the SDK, CLI, MCP server, and reference generators do not independently interpret OpenAPI.

```text
FastAPI mock -> golden OpenAPI -> strict compiler -> normalized model
                                                    |-> TypeScript SDK
                                                    |-> JSON CLI
                                                    |-> stdio MCP server
                                                    `-> synchronized references
```

The generated SDK is a thin HTTP adapter. It owns bearer headers, URL construction, JSON and multipart serialization, response decoding, success-envelope unwrapping, and `UnderwriterError`. The CLI is a thin process adapter over that SDK: argument parsing, file/stdin input, environment configuration, and JSON stdout/stderr. The MCP server is a thin stdio adapter over the SDK: generated tool schemas, input validation, binary decoding, and structured results.

The host application retains operational policy. It loads secrets and configuration, chooses request deadlines, calls one operation at a time, polls or queues durable work, maps errors, and owns retries, idempotency, persistence, caching, logging, and tracing. Keeping that ownership out of generated runtime code makes each adapter small and lets a Next.js route, shell script, or MCP host use policy native to its environment.
