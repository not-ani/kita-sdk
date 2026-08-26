# 05: Run assessments as durable operations

**What to build:** Let a caller start an assessment for an application with an uploaded document and inspect the resulting durable operation through each generated adapter. The operation progresses deterministically without a worker, while the SDK leaves observation policy to the host application.

**Blocked by:** 04: Upload documents through every adapter.

**Status:** ready-for-agent

- [ ] Starting assessment requires an authenticated existing application with at least one uploaded document.
- [ ] A valid start request returns HTTP 202 with an enveloped operation whose kind is assessment and whose initial status is pending.
- [ ] An application that is missing or not ready for assessment returns the agreed error shape and status.
- [ ] Retrieving an operation returns pending before its readiness time and succeeded afterward.
- [ ] Operation values use constrained kind and status enums plus application identifier, creation timestamp, and nullable completion timestamp.
- [ ] Operation state is derived from process-local time and state without a queue, worker, database, or background task.
- [ ] The exported contract models the 202 response and operation retrieval with concrete schemas and semantic operation identifiers.
- [ ] The compiler generates flat start-assessment and get-operation SDK methods, matching CLI commands, and matching MCP tools.
- [ ] No generated adapter automatically polls or performs hidden follow-up requests.
- [ ] Tests observe pending and succeeded states through HTTP and generated adapters without asserting internal readiness fields.

