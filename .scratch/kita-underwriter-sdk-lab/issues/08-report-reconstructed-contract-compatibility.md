# 08: Report reconstructed-contract compatibility

**What to build:** Run the completed strict compiler against the broad reconstructed Underwriter contract and report exactly which operations cannot be generated safely. Humans and automation receive the same deterministic findings, and unsupported facts never become weakened TypeScript output.

**Blocked by:** 07: Generate and retrieve the credit memo.

**Status:** ready-for-agent

- [ ] The compiler's supported OpenAPI 3.1 subset is documented in terms of accepted contract constructs and invariants.
- [ ] The golden mock contract compiles without unsupported-construct diagnostics.
- [ ] The reconstructed contract produces deterministic machine-readable JSON and human-readable Markdown compatibility reports.
- [ ] Every diagnostic contains a stable identifier, human-readable reason, exact contract pointer, and operation identifier when available.
- [ ] Diagnostics distinguish unsupported constructs, invalid supported constructs, unresolved references, missing semantic operation identifiers, invalid success envelopes, and ambiguous responses.
- [ ] The compiler never silently emits `any`, substitutes `unknown`, invents missing relationships, or chooses between conflicting definitions.
- [ ] Focused rejection fixtures prove diagnostics for each unsupported or invalid category independently of the reconstructed contract.
- [ ] Repeated compatibility runs produce byte-identical reports.
- [ ] Compatibility reports are committed and clearly describe the reconstructed contract as public evidence rather than authoritative truth.

