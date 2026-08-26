# 07: Generate and retrieve the credit memo

**What to build:** Complete the demonstration journey by generating a memo operation after assessment and retrieving the resulting credit memo through FastAPI, SDK, CLI, and MCP. A reviewer can now run the complete application-to-memo flow without any hidden SDK orchestration.

**Blocked by:** 06: Retrieve the completed credit picture.

**Status:** ready-for-agent

- [ ] Starting memo generation requires an existing application with a completed credit picture.
- [ ] A valid generation request returns HTTP 202 with an enveloped operation whose kind is memo and whose initial status is pending.
- [ ] The existing operation-retrieval interface reports the memo operation as succeeded after its deterministic readiness time.
- [ ] Retrieving a memo before generation completes returns the shared not-ready error.
- [ ] Retrieving a completed memo returns an enveloped value containing identifier, application identifier, completed status, deterministic summary, constrained recommendation, and generation timestamp.
- [ ] Memo recommendations are limited to approve, decline, and review.
- [ ] The exported contract contains concrete memo-generation, memo, and recommendation schemas.
- [ ] The compiler generates flat SDK methods, CLI commands, MCP tools, and reference metadata for generation and retrieval.
- [ ] Generated adapters perform one HTTP operation per call and do not wait, retry, or orchestrate the workflow.
- [ ] An end-to-end test runs create, retrieve, upload, assess, inspect operation, retrieve credit, generate memo, inspect operation, and retrieve memo through public interfaces.

