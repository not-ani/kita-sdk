# 01: Establish the reproducible workspace

**What to build:** Establish the smallest reproducible repository foundation on which the FastAPI contract, TypeScript compiler, generated SDK, CLI, and MCP adapters can be built without each slice inventing its own tooling. A contributor should be able to install locked dependencies and run one green baseline verification command from a clean checkout.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The repository is initialized for Git and includes the MIT license and a prominent unofficial-project disclaimer.
- [ ] Bun manages a private workspace containing compiler, SDK, CLI, and MCP package shells.
- [ ] Workspace packages are ESM-only, target Node 20 or newer, and expose package metadata suitable for eventual build output without enabling publication.
- [ ] uv exclusively manages the FastAPI project's Python interpreter and dependencies with committed reproducibility metadata.
- [ ] Local secrets, reference repositories, virtual environments, caches, and build products are ignored without ignoring reviewed contracts or generated source.
- [ ] Safe example environment variables document separate mock-server and consumer credentials without containing real secrets.
- [ ] A root verification command exists and passes the baseline workspace checks.
- [ ] The existing reconstructed contract and research findings remain intact.

