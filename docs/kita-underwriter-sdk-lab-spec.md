# Kita Underwriter SDK Lab Specification

## Problem Statement

The developer wants to demonstrate that they can design and build a credible developer platform for an underwriting product despite not having access to Kita's internal implementation or authoritative OpenAPI contract.

The available reconstructed contract is broad but uncertain. It inventories much of the public Underwriter surface, but many operations use generic request and response schemas, and important relationships between long-running operations and their results are not established. Treating that reconstruction as authoritative would turn guesses into generated code and present unsupported behavior as fact.

The project therefore needs a smaller and more honest target. It must show how a well-designed HTTP contract can drive a TypeScript SDK, CLI, MCP server, reference documentation, and compatibility reporting without pretending to reproduce Kita's private system. The generated runtime modules must remain small and unsurprising. Application frameworks such as Next.js must retain ownership of operational policy, orchestration, persistence, and observability.

## Solution

Build an unofficial **Kita Underwriter SDK Lab** containing:

- A small FastAPI reference implementation of eight Underwriter-shaped operations.
- A reviewed OpenAPI 3.1 snapshot exported from the FastAPI implementation.
- A TypeScript contract compiler that supports a strict, documented subset of OpenAPI.
- Generated TypeScript types and a thin Node SDK.
- A generated JSON-oriented CLI.
- A generated stdio MCP server.
- Generated operation, CLI, MCP, and compatibility reference material.
- Handwritten examples and an architectural explanation.
- A deterministic verification command suitable for both humans and agents.

The FastAPI implementation will preserve selected reconstructed paths and workflow concepts while deliberately defining concrete, internally consistent schemas and asynchronous behavior. Every meaningful deviation from the reconstructed contract will be documented. The mock contract is a golden executable fixture; the reconstructed contract is an adversarial compatibility fixture.

The contract compiler is the deep module in the system. It concentrates OpenAPI parsing, validation, operation modeling, diagnostics, and deterministic projection. The generated SDK, CLI, and MCP server are intentionally thin adapters. They translate the contract into useful interfaces without taking ownership of host-application policy.

## User Stories

1. As an interview reviewer, I want to run one coherent underwriting journey, so that I can evaluate the project as a working system rather than a collection of generated files.
2. As an interview reviewer, I want the project to distinguish observed facts from invented demonstration behavior, so that I can trust its technical claims.
3. As an interview reviewer, I want to see a small implementation with clear seams, so that I can assess the developer's judgment rather than their ability to accumulate machinery.
4. As an interview reviewer, I want the same contract to drive several developer surfaces, so that I can see how the approach reduces repeated maintenance.
5. As an API designer, I want FastAPI to export the golden OpenAPI contract, so that server behavior and generated artifacts share one source of truth.
6. As an API designer, I want the demonstration contract to use meaningful operation identifiers, so that generated method, command, and tool names are obvious.
7. As an API designer, I want request and response schemas to have meaningful required fields, so that generated types describe useful behavior.
8. As an API designer, I want asynchronous assessment and memo generation to return durable operations, so that long-running behavior is explicit in the contract.
9. As an API designer, I want operation statuses to be constrained enums, so that clients do not have to interpret arbitrary strings.
10. As an API designer, I want successful responses to follow one `{ data }` envelope convention, so that consumer generation remains deterministic.
11. As an API designer, I want errors to use one small stable shape, so that every generated adapter handles failures consistently.
12. As an API designer, I want JSON fields to use camelCase on the wire, so that TypeScript consumers do not require runtime key conversion.
13. As an API designer, I want unsupported OpenAPI constructs to produce diagnostics, so that the compiler never silently weakens the contract.
14. As a mock API user, I want to create an application, so that I can begin the demonstration workflow.
15. As a mock API user, I want to retrieve an application by identifier, so that I can observe its current state.
16. As a mock API user, I want to upload one financial document using multipart form data, so that file serialization is represented in the contract.
17. As a mock API user, I want to start an assessment, so that I can receive a durable operation representing asynchronous work.
18. As a mock API user, I want to retrieve an operation, so that my application can decide how and when to observe completion.
19. As a mock API user, I want to retrieve a deterministic credit picture after assessment, so that the workflow produces a typed underwriting result.
20. As a mock API user, I want to start memo generation, so that memo production is represented as a separate asynchronous action.
21. As a mock API user, I want to retrieve a completed credit memo, so that the workflow ends with a decision-ready artifact.
22. As a mock API user, I want missing or not-yet-ready resources to produce consistent errors, so that I can handle them without endpoint-specific parsing.
23. As a mock API maintainer, I want state to reset on process restart, so that the demonstration remains predictable without a database.
24. As a mock API maintainer, I want assessment and memo results to be deterministic fixtures, so that tests do not depend on an LLM, worker, or external system.
25. As a Python contributor, I want Python dependencies and commands managed through uv, so that setup and CI are reproducible.
26. As a contract compiler maintainer, I want to parse the golden OpenAPI document into one typed operation model, so that all projections use the same facts.
27. As a contract compiler maintainer, I want the supported OpenAPI subset documented, so that limitations are intentional and reviewable.
28. As a contract compiler maintainer, I want malformed or ambiguous supported constructs to fail compilation, so that generated code is never based on guesses.
29. As a contract compiler maintainer, I want output to be deterministic, so that generated changes are meaningful in review.
30. As a contract reviewer, I want the reconstructed contract evaluated against the supported subset, so that I can see exactly what prevents safe generation.
31. As a contract reviewer, I want machine-readable compatibility results, so that automation can process diagnostics.
32. As a contract reviewer, I want a concise Markdown compatibility report, so that humans can review the same findings easily.
33. As a contract reviewer, I want every diagnostic to identify its operation and contract location, so that uncertainty can be investigated without searching the whole document.
34. As a Node developer, I want one obvious `Underwriter` client, so that initialization is easy to discover.
35. As a Node developer, I want to provide the API key explicitly, so that my framework retains control of secret loading.
36. As a Node developer, I want to override the base URL, so that I can target the local mock or another compatible deployment.
37. As a Node developer, I want to inject `fetch`, so that my application can supply its own instrumentation or testing behavior.
38. As a Node developer, I want flat domain-named methods, so that I can find operations without learning generated HTTP names or resource namespace machinery.
39. As a Node developer, I want required path identifiers to be positional arguments, so that simple calls remain concise.
40. As a Node developer, I want request bodies to be strongly typed, so that incorrect calls fail during development.
41. As a Node developer, I want request cancellation forwarded through `AbortSignal`, so that my framework can control request lifetime.
42. As a Node developer, I want successful methods to return the unwrapped domain value, so that normal application code does not handle transport envelopes.
43. As a Node developer, I want non-success responses represented by one predictable error class, so that I can map upstream failures consistently.
44. As a Node developer, I want native network and abort failures left intact, so that the SDK does not erase platform behavior.
45. As a Next.js developer, I want the SDK to avoid loading environment variables, so that configuration remains explicit in my server module.
46. As a Next.js developer, I want the SDK to avoid retries, polling, and background orchestration, so that those policies remain integrated with my queue, route, or job system.
47. As a Next.js developer, I want the SDK to avoid caching and persistence, so that it does not conflict with my application's data model.
48. As a TypeScript developer, I want compile-time misuse examples tested, so that the advertised developer experience is enforced.
49. As a CLI user, I want one generated command per operation, so that the CLI remains a transparent projection of the contract.
50. As a CLI user, I want path identifiers and file paths to be positional, so that simple invocations are readable.
51. As a CLI user, I want structured request bodies accepted from a file or standard input, so that nested JSON does not require complicated generated flags.
52. As a CLI user, I want successful output emitted as JSON on standard output, so that commands compose with other tools.
53. As a CLI user, I want errors emitted on standard error with a nonzero exit code, so that scripts can detect failures reliably.
54. As a CLI user, I want credentials loaded outside command history, so that secrets are not exposed as CLI arguments.
55. As an MCP client, I want one generated tool per operation, so that tool behavior remains traceable to the contract.
56. As an MCP client, I want tool input schemas generated from OpenAPI, so that invalid arguments are rejected before an HTTP call.
57. As an MCP client, I want tool results to contain unwrapped structured data, so that agents do not parse transport envelopes.
58. As an MCP client, I want the server to use stdio, so that it can run locally without deployment or session infrastructure.
59. As an MCP client, I want credentials supplied through process configuration rather than tool arguments, so that secrets are not exposed to models.
60. As a documentation reader, I want operation reference material generated from the contract, so that endpoint facts stay synchronized.
61. As a documentation reader, I want CLI and MCP reference material generated from the same operation model, so that every surface describes the same capabilities.
62. As a Node developer, I want a handwritten Next.js example, so that I can see the intended division between the SDK and host application.
63. As a CLI user, I want a handwritten end-to-end example, so that I can exercise the workflow without understanding the generator.
64. As an MCP user, I want a handwritten configuration example, so that I can connect the generated server correctly.
65. As a contributor, I want generated files committed, so that I can review contract-driven changes without running generation first.
66. As a contributor, I want generated files identified as generated, so that I do not edit them manually.
67. As a contributor, I want one verification command, so that I can prove the whole workspace is healthy without remembering package-specific commands.
68. As a contributor, I want the project to use ESM and Node 20 or newer, so that runtime assumptions remain small and explicit.
69. As a contributor, I want the TypeScript packages configured like publishable packages while remaining private, so that package quality is demonstrated without unofficial publication.
70. As a CI maintainer, I want locked Python and TypeScript dependencies, so that verification is reproducible.
71. As a CI maintainer, I want OpenAPI export and generation drift checked, so that committed artifacts cannot silently become stale.
72. As a CI maintainer, I want the SDK, CLI, and MCP adapters exercised against the mock through HTTP, so that generation is proven at the highest useful seam.
73. As an agent maintaining the project, I want deterministic commands and explicit diagnostics, so that repetitive work can be automated without implicit decisions.
74. As a human reviewer, I want contract conflicts to require review, so that an agent cannot silently resolve incompatible evidence.
75. As a repository visitor, I want an unofficial-project disclaimer and clear provenance, so that the demonstration cannot be mistaken for a Kita release.
76. As a repository visitor, I want an MIT license, so that the terms of the demonstration are explicit.

## Implementation Decisions

### Product and repository posture

- The project is named **Kita Underwriter SDK Lab** and is explicitly unofficial.
- The project demonstrates a reusable contract-to-tooling system; it does not claim to reproduce Kita's private implementation.
- Workspace packages use the internal names `@kita-lab/compiler`, `@kita-lab/sdk`, `@kita-lab/cli`, and `@kita-lab/mcp`.
- TypeScript packages are structured like publishable packages, including explicit exports, declarations, and CLI executable metadata, but remain private and have no release automation.
- TypeScript output is ESM-only and targets Node 20 or newer.
- Bun manages the TypeScript workspace. Python is managed exclusively through uv with a committed lockfile and pinned interpreter configuration.
- The repository is initialized as a Git repository and uses the MIT license.
- Local reference repositories, secrets, caches, virtual environments, and build products are ignored. Reviewed contracts and generated source are committed.

### Contract sources

- The golden contract is exported from the FastAPI reference implementation and committed as an OpenAPI 3.1 snapshot.
- The reconstructed Underwriter OpenAPI remains a separate compatibility fixture.
- The golden contract is authoritative only for the local demonstration.
- The reconstructed contract is never silently normalized into stronger types.
- Meaningful differences between the golden contract and reconstructed public evidence are documented as deliberate decisions.

### FastAPI reference implementation

- The implementation exposes exactly these eight Underwriter-shaped operations:
  - `POST /api/v1/applications`
  - `GET /api/v1/applications/{id}`
  - `POST /api/v1/applications/{id}/documents`
  - `POST /api/v1/applications/{id}/assessment/run`
  - `GET /api/v1/operations/{id}`
  - `GET /api/v1/applications/{id}/credit`
  - `POST /api/v1/applications/{id}/memo/generate`
  - `GET /api/v1/applications/{id}/memo`
- Operation identifiers are semantic and consumer-oriented: create application, get application, upload document, start assessment, get operation, get credit picture, generate memo, and get memo.
- All eight operations require one bearer credential using the `Authorization` header.
- FastAPI reads the mock credential from `KITA_MOCK_API_KEY`.
- Successful JSON responses use one required `{ data: T }` envelope.
- Error responses are not placed in the success envelope. They use one direct `{ code: string, message: string }` shape.
- FastAPI's validation errors are normalized into the same error shape.
- Demonstrated error statuses are 401 for unauthorized requests, 404 for missing resources, 409 for resources that are not ready, and 422 for invalid requests.
- Public JSON fields use camelCase. Python implementation names may remain snake_case internally through Pydantic aliases.
- Timestamps use an OpenAPI date-time string representation.
- Application creation requires a borrower name.
- An application contains an identifier, borrower name, constrained status, and creation timestamp.
- A document upload accepts one multipart file and returns a document containing its identifier, application identifier, filename, content type, and constrained status.
- Starting assessment accepts the application identifier and returns a durable operation with HTTP 202.
- Starting memo generation accepts the application identifier and returns a durable operation with HTTP 202.
- An operation contains its identifier, application identifier, kind, constrained status, creation timestamp, and nullable completion timestamp.
- Operation kinds are limited to assessment and memo.
- Operation statuses are limited to pending and succeeded for the deterministic demonstration.
- The implementation stores an internal readiness timestamp and derives operation status when an operation is read. It does not require a worker or queue.
- A completed assessment makes a deterministic credit picture available for the application.
- The credit picture contains annual revenue, EBITDA, total debt, debt service coverage ratio, and a constrained risk rating.
- A completed memo operation makes a deterministic credit memo available for the application.
- The credit memo contains its identifier, application identifier, completed status, summary, recommendation, and generation timestamp.
- Memo recommendations are limited to approve, decline, and review.
- All state is process-local and resets when the FastAPI process restarts.
- No database, migration system, worker, queue, LLM, or external API participates in mock behavior.

### Contract compiler

- The compiler is the system's deep module. Its external interface accepts an OpenAPI document and produces a validated operation model, generated artifacts, or explicit diagnostics.
- The initial compiler supports a strict OpenAPI 3.1 subset rather than claiming general OpenAPI compatibility.
- The supported subset includes JSON objects, arrays, primitives, enums, references, path parameters, JSON request bodies, multipart file uploads, declared success responses, declared error responses, bearer authentication, operation identifiers, descriptions, and tags.
- The compiler requires every generated operation to have a unique semantic operation identifier.
- The compiler requires successful JSON response schemas to expose a required `data` property. Generated consumer methods return that property's type.
- The compiler does not add retry safety, idempotency, polling policy, workflow semantics, or field-name transformations.
- Unsupported or ambiguous constructs produce diagnostics. The compiler never substitutes `any`, silently emits `unknown`, or resolves conflicts by preference.
- Each diagnostic includes the operation identifier when available, a JSON pointer into the source document, a stable diagnostic identifier, and a human-readable reason.
- Compatibility output is emitted as both machine-readable JSON and human-readable Markdown.
- All generators consume one normalized operation model. The SDK, CLI, MCP server, and reference generators do not parse OpenAPI independently.
- Generated output is deterministic and committed.
- Generated files carry a concise generated-file header containing the source contract identity and compiler version.

### Node SDK

- The SDK follows UploadThing's interface discipline while retaining the ownership level of Kita's public “no SDK, no magic” Python example.
- The SDK exports one obvious `Underwriter` class.
- Construction requires an explicit API key and optionally accepts a base URL and injected `fetch` implementation.
- The SDK does not read environment variables.
- The SDK exposes one flat domain-named method for each of the eight operations.
- A method with one path identifier accepts that identifier positionally.
- A request body follows required positional path identifiers.
- A final optional request-options argument contains only `AbortSignal` support initially.
- The SDK owns bearer authentication, URL construction, path interpolation, JSON serialization, multipart serialization, JSON decoding, success-envelope unwrapping, and conversion of non-success responses into `UnderwriterError`.
- Successful SDK methods return generated domain values directly rather than HTTP response wrappers.
- `UnderwriterError` exposes the HTTP status and parsed error body.
- Native network errors and abort errors are not reclassified.
- The SDK uses generated TypeScript types but performs no Zod or other runtime schema validation.
- The SDK does not expose a raw-request escape hatch or parallel low-level client.
- The SDK does not implement retries, idempotency, request-ID generation, polling, workflow orchestration, caching, persistence, logging, tracing, environment loading, or filesystem writes.

### CLI

- The CLI is a thin adapter over the generated SDK.
- It provides one command per generated SDK operation.
- Path identifiers and file paths are positional arguments.
- Structured JSON bodies are read from a specified file or standard input rather than expanded into generated nested flags.
- Successful domain values are serialized as JSON to standard output.
- Errors are written to standard error and result in a nonzero exit status.
- The CLI reads `KITA_API_KEY` and optionally `KITA_API_BASE` from its process environment.
- The CLI does not accept the API key as a command-line argument.
- The CLI has no prompts, stored profiles, interactive configuration, retry behavior, polling, workflow commands, or output-format matrix.

### MCP server

- The MCP server is a thin adapter over the generated SDK.
- It uses stdio transport only.
- It exposes one tool for each of the eight operations.
- Tool names come from semantic OpenAPI operation identifiers.
- Tool input schemas are generated from the supported OpenAPI schema subset.
- All eight mock operations are exposed; the small demonstration does not add an allowlist or policy subsystem.
- Tool results contain unwrapped structured domain data.
- The MCP process reads the API key and base URL from environment configuration. Credentials are never tool arguments.
- The MCP server does not orchestrate several operations, retry requests, poll operations, host an HTTP endpoint, or manage sessions.

### Documentation and maintenance

- Operation reference material, SDK method facts, CLI command reference, MCP tool reference, and compatibility reports are generated from the normalized operation model.
- The Next.js usage example, CLI workflow example, MCP configuration example, architecture explanation, provenance explanation, and reconstructed-contract limitations are handwritten.
- Handwritten TypeScript examples are type-checked in CI.
- Maintenance is agent-friendly through deterministic commands and explicit diagnostics.
- The project does not embed an autonomous agent framework or documentation crawler.
- The root command surface includes contract export, generation, contract checking, and complete verification commands.

### Continuous integration

- One GitHub Actions workflow installs Python through uv and TypeScript dependencies through Bun using locked dependency state.
- CI runs one root verification command.
- There is no deployment, release, coverage service, or runtime-version matrix.

## Testing Decisions

- Good tests assert observable behavior through module interfaces. They do not assert implementation details, internal in-memory collections, code-generation helper calls, or private transport state.
- The primary testing seam is end to end: export the FastAPI OpenAPI contract, generate the SDK/CLI/MCP artifacts, then exercise each generated adapter against FastAPI through HTTP.
- The secondary testing seam invokes the compiler with the reconstructed contract and asserts explicit compatibility diagnostics. It exists because unsupported-contract behavior is not observable through the golden runtime workflow.
- FastAPI tests cover bearer authentication, validation normalization, application creation and retrieval, multipart upload, missing resources, not-ready resources, operation transitions, credit-picture availability, and memo availability.
- Contract snapshot tests export OpenAPI from the FastAPI application without relying on a manually edited schema and compare it with the committed golden snapshot.
- Compiler tests cover every supported schema and operation construct used by the golden contract.
- Compiler tests include focused rejection fixtures for missing operation identifiers, unsupported schemas, ambiguous success responses, invalid success envelopes, unresolved references, and other unsupported constructs.
- Determinism tests generate artifacts more than once from the same contract and require byte-identical output.
- SDK compile-time tests prove correct input and output inference and use expected TypeScript errors to demonstrate rejected misuse.
- SDK HTTP tests verify authentication, URL interpolation, JSON bodies, multipart bodies, success-envelope unwrapping, error conversion, base-URL overrides, injected `fetch`, and `AbortSignal` forwarding through the public SDK methods.
- SDK tests do not test retries, polling, idempotency, runtime schema validation, environment loading, or raw HTTP access because those features do not exist.
- CLI integration tests invoke generated commands against the running mock and assert standard output, standard error, exit status, positional identifier handling, JSON input handling, and file upload handling.
- MCP integration tests enumerate the generated tools, validate their input schemas, invoke representative read and write tools against the mock, and assert unwrapped structured results.
- Compatibility tests require both JSON and Markdown reports and assert that diagnostics identify exact operations and contract locations.
- Documentation checks verify generated references are current and handwritten TypeScript examples compile.
- The root verification command checks Python tests, OpenAPI drift, compiler tests, generated-file drift, TypeScript type checking, SDK tests, CLI tests, MCP tests, and documentation checks.
- Prior art includes Kita's public Python examples for endpoint vocabulary and workflow sequencing, plus UploadThing's compile-time misuse, injected transport, and integration-testing patterns.
- No test depends on Kita's live API or the real credential stored locally.

## Out of Scope

- Claiming that the mock reproduces Kita's private implementation or authoritative contract.
- Generating a production SDK directly from every operation in the reconstructed 152-operation contract.
- Silent approximation of generic, conflicting, or uncertain reconstructed schemas.
- Live Kita API calls, smoke tests, or mutation tests.
- Automated browsing of Kita documentation or autonomous contract resolution.
- Full OpenAPI 3.1 support.
- Applications listing, intake, borrower authentication, products, policy configuration, integrations, exports, webhook management, webhook verification, and portfolio workflows.
- Automatic retries, backoff, jitter, or `Retry-After` interpretation.
- Idempotency-key generation, persistence, conflict detection, or replay handling.
- SDK polling helpers, background jobs, queues, or workflow orchestration.
- Request-ID generation or a request-correlation subsystem.
- SDK runtime schema validation with Zod or another validator.
- A raw SDK escape hatch or alternate response-return mode.
- Resource namespaces or generated framework-specific SDK adapters.
- SDK environment-variable loading, caching, logging, tracing, persistence, or filesystem output.
- Database persistence, schema migrations, durable queues, financial calculations, or LLM-backed underwriting.
- Rich interactive CLI behavior, saved profiles, prompts, colorized tables, or multiple output formats.
- Hosted or HTTP MCP transports, MCP sessions, and remote deployment.
- CommonJS, legacy Node versions, or browser-specific builds.
- npm publication, release automation, package provenance signing, or changelog automation.
- Docker images, cloud deployment, hosted documentation, or production operations.
- Performance benchmarking, load testing, production security hardening, multi-tenancy, or rate limiting.

## Further Notes

- Kita Underwriter turns borrower applications and financial documents into a structured credit picture and credit memo, but the lender remains the decision maker. The mock should preserve that vocabulary without pretending to implement real credit policy.
- The broad reconstructed contract is valuable precisely because it is imperfect. Its compatibility report demonstrates how the compiler handles incomplete real-world inputs without weakening correctness.
- The success wrapper is a wire-level contract decision. Generated SDK, CLI, and MCP interfaces hide it by returning `data` directly.
- “UploadThing-inspired” refers to a small, deliberate constructor, flat domain methods, excellent inferred types, injectable transport, and compile-time DX tests. It does not mean copying UploadThing's package count, Effect-based runtime schemas, framework adapters, or upload-specific machinery.
- “No magic” means callers can predict that one method performs one HTTP operation. Host applications retain orchestration and operational policy.
- Complexity is intentionally concentrated in the compiler. The runtime adapters remain small because their role is translation, not application ownership.
- Any future expansion should begin with a concrete contract need. Retries, polling helpers, overlays, runtime validation, additional transports, and new endpoints are not latent requirements to implement preemptively.
