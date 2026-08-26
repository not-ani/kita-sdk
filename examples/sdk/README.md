# Node SDK examples

These examples construct `Underwriter` with an explicit process-owned credential. The SDK never reads environment variables itself.

Start the mock from the repository root:

```sh
KITA_MOCK_API_KEY=local-development-key \
  uv run --project mock uvicorn app.main:app --app-dir mock
```

In another shell, configure the consumer and run one of the examples:

```sh
export KITA_API_KEY=local-development-key
export KITA_API_BASE=http://127.0.0.1:8000

bun examples/sdk/quickstart.ts
bun examples/sdk/full-workflow.ts examples/cli/financials.csv
bun examples/sdk/custom-fetch.ts app_123
```

- [`quickstart.ts`](quickstart.ts) creates one application with a bounded request lifetime.
- [`full-workflow.ts`](full-workflow.ts) exercises all eight SDK methods. Its polling loop is application policy, not SDK behavior.
- [`custom-fetch.ts`](custom-fetch.ts) injects an observed transport and handles `UnderwriterError` without reclassifying native network or abort failures.

The mock resets whenever its process restarts. Replace example identifiers such as `app_123` with values returned by the current process.
