# 10: Close the verification and CI loop

**What to build:** Provide one trustworthy repository gate that proves the FastAPI contract, compiler, committed artifacts, generated adapters, compatibility reports, and documentation agree. The same command runs locally and in CI without contacting Kita or publishing anything.

**Blocked by:** 09: Publish synchronized references and examples.

**Status:** ready-for-agent

- [ ] One root verification command runs the complete Python and TypeScript verification suite from locked dependencies.
- [ ] Verification covers FastAPI authentication, validation, application, document, operation, credit, and memo behavior through HTTP interfaces.
- [ ] Verification re-exports OpenAPI and fails when the committed golden snapshot is stale.
- [ ] Verification covers supported compiler constructs, explicit rejection diagnostics, and deterministic generation.
- [ ] Verification regenerates committed SDK, CLI, MCP, reference, and compatibility artifacts and fails on drift.
- [ ] Verification type-checks generated packages and handwritten examples.
- [ ] Verification runs SDK compile-time misuse tests and HTTP integration tests.
- [ ] Verification runs CLI process-level integration tests and MCP tool-generation and invocation tests against the mock.
- [ ] Test server startup, readiness, and shutdown are deterministic and do not leak processes.
- [ ] No verification step reads the real local Kita credential or calls Kita's live API.
- [ ] One GitHub Actions workflow installs Python through uv, installs Bun dependencies from the lockfile, and runs the root verification command.
- [ ] CI does not deploy, publish, release, upload coverage, or run an unnecessary runtime matrix.
