Ignore this, I didn't end up using it
**What we're doing:**
Build a typed TypeScript SDK for the Kita Underwriter API

**Desired end state:**
A small, production-quality SDK that:

- covers the main Underwriter workflows,
- has typed requests and responses,
- handles auth, errors, idempotency, polling, retries, and request IDs,
- includes clear examples and generated reference docs,
- validates behavior against the live API,
- detects contract or documentation drift,
- can be maintained mostly through an agent-driven workflow.

The result should be credible as an external contribution to Kita, not a demo.

**Process:**

1. Audit Kita's public docs, examples, MCP package, and live API.
2. Reconstruct the relevant Underwriter API contract.
3. Record uncertain fields or behavior instead of guessing.
4. Generate TypeScript types from the normalized contract.
5. Build a thin handwritten client around those types.
6. Implement the main workflows first: applications, intake, documents, operations, credit, memos, and webhooks.
7. Add live smoke tests using the Kita API key from `.env`.
8. Add tests for auth, errors, retries, polling, and idempotency.
9. Generate reference docs and examples from the same contract.
10. Add an agent workflow that checks Kita's docs and API for changes, updates the contract, regenerates the SDK, and reports anything that needs human review.
11. Keep the implementation small enough that Kita could realistically review or adopt it.

## SDK target

Build a typed TypeScript SDK for the Kita Underwriter API.

Prioritize:

- applications,
- intake,
- documents,
- credit picture,
- credit memos,
- durable operations,
- exports,
- webhooks,
- authentication,
- idempotency,
- request IDs,
- retries,
- polling,
- and useful typed errors.

The SDK should be backed by a normalized contract rather than handwritten endpoint types.

## Agent-driven maintenance target

Build the SDK pipeline so agents can handle the repetitive work:

Kita first-party sources
→ extract contract facts
→ compare sources
→ normalized OpenAPI
→ validate schema
→ generate TypeScript types
→ generate SDK surface
→ generate reference docs
→ run live smoke tests
→ report drift

Do not let an agent silently resolve conflicting API definitions.

If the docs, examples, reconstructed OpenAPI, and live API disagree, create a report that shows the exact disagreement and requires review.

The goal is to make routine API maintenance cheap without making correctness implicit.
