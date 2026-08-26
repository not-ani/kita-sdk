# Provenance and deliberate deviations

This repository is an unofficial, independent demonstration. It is not a Kita product, is not endorsed by Kita, and does not claim fidelity with Kita's private implementation or an authoritative production contract.

## Two contract roles

[`contracts/golden.openapi.json`](../contracts/golden.openapi.json) is the reviewed, executable source of truth only for the local FastAPI demonstration. Its concrete schemas and behavior are intentionally small enough to compile without guessing. Server export drift, generated runtime code, and generated references are checked against this snapshot.

[`docs/kita-underwriter-reconstructed.openapi.yaml`](kita-underwriter-reconstructed.openapi.yaml) is a broad, third-party reconstruction assembled from public evidence. It is retained as an adversarial compatibility fixture, not silently strengthened or used to generate the runtime. The committed [machine-readable](../generated/reference/reconstructed-compatibility.json) and [human-readable](../generated/reference/reconstructed-compatibility.md) reports show exactly where it exceeds or conflicts with the compiler subset. Earlier source notes are preserved in [`findings.md`](findings.md).

## Deliberate lab decisions

| Public/reconstructed evidence | Deliberate demonstration behavior |
| --- | --- |
| Application creation is richer and public examples use snake_case fields. | Creation requires only the invented camelCase `borrowerName`. |
| Document examples describe plural `files` and multiple uploads. | Upload accepts exactly one multipart field named `file`. |
| Operations expose richer type, progress, result/error, and failure/cancellation states. | Operations use `kind`, timestamps, and only `pending | succeeded`, becoming ready deterministically in process. |
| Public material shows both request-owned and durable memo routes. | The lab models only durable `POST .../memo/generate` followed by `GET .../memo`. |
| Public errors commonly show `{ message }` and document more statuses and headers. | The lab invents direct `{ code, message }` errors for 401, 404, 409, and 422. |
| Public Underwriter material supports `ApiKey` and `Bearer`, documents 403 permission failures, and names `KITA_UNDERWRITER_API_KEY` for its MCP package. | The lab accepts only bearer authentication, models no 403 response, and uses the local consumer variable `KITA_API_KEY`. |
| Public material discusses idempotency keys, request IDs, scopes, rate limits, and broader server failures. | Those constructs are omitted; the SDK does not infer or implement them. |
| Public workflows do not establish one mandatory dependency graph. | Upload -> assessment -> credit -> memo is a coherent local demonstration journey, not a claim about the only Kita workflow. |

The mock also uses process-local state, deterministic fixtures, and no database, queue, worker, financial engine, LLM, or live Kita service. These choices make the contract executable and reviewable; they must not be generalized into claims about Kita's production system.
