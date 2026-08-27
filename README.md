**Why:** Before our call today, I wanted to actually understand the product, so I tried integrating with the Underwriter API myself. I couldn't find an OpenAPI route, so I ended up tracing the public API surface and reconstructing enough of the contract to generate a small typed SDK. Rather than hand-writing an SDK just for Kita, I spent some time building a compiler that generates all of this from any given OpenAPI spec.

**What:** A project that takes an OpenAPI spec and generates a typed SDK, an MCP server, and a CLI.

Node only for now, no Python yet. The docs advertise SDKs in multiple languages, but this is a foundational base to build from.

One caveat: I spent under an hour on this. It's a super basic MVP, not production ready by any means.

Everything below this line is LLM generated.

# Kita Underwriter SDK Lab

> [!IMPORTANT]
> This is an unofficial, independent demonstration project. It is not a Kita product, is not endorsed by Kita, and must not be treated as an authoritative Kita API or SDK.

This lab explores how a small reviewed HTTP contract can drive a TypeScript SDK, CLI, MCP server, and synchronized reference documentation. It demonstrates a design approach against a local mock; it does not reproduce or make claims about Kita's private system.

## Prerequisites

- [Bun](https://bun.sh/) 1.3.10
- [uv](https://docs.astral.sh/uv/)
- Node.js 20 or newer for the eventual generated packages

## Install locked dependencies

```sh
bun --no-env-file install --frozen-lockfile
uv sync --project mock --frozen
```

Copy `.env.example` to `.env` only when running local services. Its values are local placeholders and are not real credentials.

## Verify

From the repository root:

```sh
bun --no-env-file run verify
```

The gate restores both locked environments without loading `.env`, tests and drift-checks the mock contract, checks generated artifacts, builds and type-checks the packages and handwritten TypeScript examples, and exercises the SDK, CLI, and MCP surfaces against an isolated local mock through HTTP. It removes inherited `KITA_*` values before any verification step, so a real local credential or API base cannot participate.

## Workspace

- `mock` — uv-managed FastAPI reference implementation
- `packages/compiler` — strict OpenAPI contract compiler
- `packages/sdk` — generated Node SDK
- `packages/cli` — generated JSON-oriented CLI
- `packages/mcp` — generated stdio MCP server

## Read and try

The compiler is the deep module; the SDK, CLI, and MCP server are deliberately thin adapters. The [architecture guide](docs/architecture.md) explains the ownership boundary. Generated facts stay synchronized through the normalized operation model:

- [HTTP operations and schemas](generated/reference/operations.md)
- [SDK methods](generated/reference/sdk.md)
- [CLI commands](generated/reference/cli.md)
- [MCP tools](generated/reference/mcp.md)

Handwritten examples show [direct Node SDK usage](examples/sdk/README.md), a [Next.js server route](examples/nextjs/README.md), a [complete CLI journey](examples/cli/README.md), and [local stdio MCP configuration and calls](examples/mcp/README.md). Each host explicitly supplies its credential; credentials are never SDK-loaded or exposed as CLI/MCP operation arguments.

## Evidence, not endorsement

The [provenance and deviations guide](docs/provenance.md) distinguishes the golden demonstration contract from the reconstructed public-evidence fixture and records the behavior this lab deliberately invents or narrows. The exact accepted compiler surface is documented in [`docs/compiler-supported-subset.md`](docs/compiler-supported-subset.md), with committed [JSON](generated/reference/reconstructed-compatibility.json) and [Markdown](generated/reference/reconstructed-compatibility.md) compatibility evidence. None of these artifacts imply Kita endorsement or authoritative production-contract fidelity.

## License

MIT. See [`LICENSE`](LICENSE).
