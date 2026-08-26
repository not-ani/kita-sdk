# 02: Generate the create-application tracer bullet

**What to build:** Make application creation work as the first complete contract-to-consumer tracer bullet. A caller authenticates to FastAPI, creates an application, and receives the same typed domain value through the generated Node SDK, CLI command, and MCP tool. This slice establishes the normalized operation model and generation conventions that later operations extend.

**Blocked by:** 01: Establish the reproducible workspace.

**Status:** ready-for-agent

- [ ] FastAPI accepts an authenticated create-application request containing a required borrower name.
- [ ] Successful creation returns HTTP 201 with the required success envelope and a camelCase application value containing its identifier, borrower name, constrained status, and creation timestamp.
- [ ] Unauthorized and invalid requests use the agreed direct error shape and statuses.
- [ ] FastAPI exports a deterministic OpenAPI 3.1 snapshot without requiring a running network server.
- [ ] The compiler parses the schema, reference, enum, bearer-authentication, request-body, success-envelope, error-response, operation-identifier, description, and tag constructs used by this operation.
- [ ] The generated `Underwriter` client requires an explicit API key, supports optional base URL and `fetch` injection, and exposes a flat typed create-application method.
- [ ] The SDK method unwraps the success envelope and returns the generated application value directly.
- [ ] A generated CLI command reads structured input from a file or standard input and emits the application as JSON.
- [ ] A generated stdio MCP tool validates structured input and returns the unwrapped application value without accepting credentials as tool arguments.
- [ ] Generated reference metadata describes the HTTP operation, SDK method, CLI command, and MCP tool from the same normalized operation model.
- [ ] Generated source is deterministic, committed, and carries the agreed concise generated-file header.
- [ ] End-to-end tests exercise application creation through FastAPI, SDK, CLI, and MCP interfaces.

