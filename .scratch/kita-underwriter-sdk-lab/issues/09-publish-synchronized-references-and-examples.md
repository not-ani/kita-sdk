# 09: Publish synchronized references and examples

**What to build:** Present the working system with references generated from the normalized operation model and concise handwritten examples showing how real Node, CLI, and MCP users consume it. The documentation must make the project's provenance, deliberate deviations, and ownership line obvious.

**Blocked by:** 03: Retrieve applications and normalize HTTP errors; 07: Generate and retrieve the credit memo; 08: Report reconstructed-contract compatibility.

**Status:** ready-for-agent

- [ ] Generated reference material covers all eight HTTP operations and their schemas, statuses, authentication, descriptions, and tags.
- [ ] Generated SDK reference material documents every flat method, positional input, request option, return type, and `UnderwriterError` behavior.
- [ ] Generated CLI reference material documents every command, positional argument, structured input convention, environment variable, output, and exit behavior.
- [ ] Generated MCP reference material documents every tool, input schema, binary-input convention, result, environment variable, and stdio transport.
- [ ] A handwritten Next.js example demonstrates explicit secret loading, client construction, one-operation calls, application-owned orchestration, and error mapping.
- [ ] A handwritten CLI example demonstrates the complete application-to-memo journey using JSON composition.
- [ ] A handwritten MCP configuration and usage example demonstrates local stdio execution without exposing credentials as tool inputs.
- [ ] The architecture explanation identifies the compiler as the deep module and the SDK, CLI, and MCP server as thin adapters.
- [ ] Provenance documentation distinguishes the golden demonstration contract from the reconstructed compatibility fixture and records deliberate deviations.
- [ ] The README prominently identifies the project as unofficial and does not claim Kita endorsement or private-contract fidelity.
- [ ] Handwritten TypeScript examples compile, and generated documentation is deterministic and committed.

