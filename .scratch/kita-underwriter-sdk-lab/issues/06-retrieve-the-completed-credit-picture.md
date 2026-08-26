# 06: Retrieve the completed credit picture

**What to build:** Expose a typed deterministic credit picture after assessment succeeds, while clearly rejecting requests made before the result is ready. The same contract facts must appear through FastAPI, SDK, CLI, MCP, and generated reference metadata.

**Blocked by:** 05: Run assessments as durable operations.

**Status:** ready-for-agent

- [ ] An application with a succeeded assessment returns an enveloped credit picture.
- [ ] The credit picture contains application identifier, annual revenue, EBITDA, total debt, debt service coverage ratio, and a constrained low, medium, or high risk rating.
- [ ] Credit-picture values are deterministic and require no financial engine, LLM, or external dependency.
- [ ] Requests made before assessment completion return HTTP 409 with the shared not-ready error.
- [ ] Missing applications return the shared not-found error.
- [ ] The exported contract contains concrete credit-picture and risk-rating schemas.
- [ ] The compiler generates the flat SDK method, CLI command, MCP tool, and reference metadata without introducing calculation or polling behavior.
- [ ] Each generated adapter returns the unwrapped credit picture.
- [ ] End-to-end tests cover ready, not-ready, missing, and unauthorized behavior through public interfaces.

