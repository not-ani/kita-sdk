# Kita Underwriter SDK Lab

> [!IMPORTANT]
> This is an unofficial, independent demonstration project. It is not a Kita product, is not endorsed by Kita, and must not be treated as an authoritative Kita API or SDK.

This lab explores how a small reviewed HTTP contract can drive a TypeScript SDK, CLI, MCP server, and reference documentation. The reconstructed public contract and the research findings that informed the project remain available under [`docs/`](docs/); they are evidence and compatibility fixtures, not private or authoritative Kita specifications.

## Prerequisites

- [Bun](https://bun.sh/) 1.3.10
- [uv](https://docs.astral.sh/uv/)
- Node.js 20 or newer for the eventual generated packages

## Install locked dependencies

```sh
bun install --frozen-lockfile
uv sync --project mock --frozen
```

Copy `.env.example` to `.env` only when running local services. Its values are local placeholders and are not real credentials.

## Verify

From the repository root:

```sh
bun run verify
```

The baseline gate restores both locked environments, imports the FastAPI runtime, and builds all four TypeScript package shells.

## Workspace

- `mock` — uv-managed FastAPI reference implementation
- `packages/compiler` — strict OpenAPI contract compiler
- `packages/sdk` — generated Node SDK
- `packages/cli` — generated JSON-oriented CLI
- `packages/mcp` — generated stdio MCP server

## License

MIT. See [`LICENSE`](LICENSE).
