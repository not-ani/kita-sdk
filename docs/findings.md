# Kita SDK source pack

## Official sources

- Kita documentation: [Kita Underwriter API docs](https://www.kita.ai/documentation?utm_source=chatgpt.com)
- Kita integrations page: [Kita integrations and SDKs](https://www.kita.ai/integrations?utm_source=chatgpt.com)
- Kita Capture portal: [Kita Capture portal](https://portal.kita.ai/?utm_source=chatgpt.com)
- Kita GitHub organization: [Kita-Technologies on GitHub](https://github.com/Kita-Technologies?utm_source=chatgpt.com)
- Official API examples: [kita-api-examples](https://github.com/Kita-Technologies/kita-api-examples?utm_source=chatgpt.com)
- Official MCP package: [kita-docs-mcp on npm](https://www.npmjs.com/package/kita-docs-mcp?utm_source=chatgpt.com)
- Underwriter application: [Kita Underwriter](https://underwriter.kita.ai/?utm_source=chatgpt.com)
- Underwriter console used to create the working key: [Kita console](https://console.kita.ai/?utm_source=chatgpt.com)

## Underwriter API

Official base URL:

`https://underwriter.kita.ai/api/v1`

The docs describe the Underwriter API as OpenAPI 3.1 with 152 operations. They cover applications, borrowers, documents, underwriting, credit memos, Credit Officer workflows, operations, integrations, API keys, and webhooks.

The docs say lender API keys start with:

`kita_uw_`

Supported authentication:

`Authorization: ApiKey kita_uw_...`

or:

`Authorization: Bearer kita_uw_...`

A valid key without enough permissions should receive HTTP 403.

## OpenAPI endpoints

Documented OpenAPI endpoint:

[Documented v1 OpenAPI endpoint](https://underwriter.kita.ai/api/v1/openapi?utm_source=chatgpt.com)

The official docs call this endpoint public and describe the returned OpenAPI document as the source of truth for request bodies, parameters, responses, async behavior, and idempotency.

Observed behavior:

`/api/v1/openapi` returns HTTP 200, but it is not an OpenAPI document.

Response headers include:

`Content-Type: text/html; charset=utf-8`

`X-Matched-Path: /_not-found`

`X-Powered-By: Next.js`

The body is Kita's `404 Page not found` page.
This is a soft 404. Automated tooling can see HTTP 200 and save the HTML error page as though it were the OpenAPI contract.

Other discovered routes:

- [v2 OpenAPI route](https://underwriter.kita.ai/api/v2/openapi?utm_source=chatgpt.com) → HTTP 401
- [v3 OpenAPI route](https://underwriter.kita.ai/api/v3/openapi?utm_source=chatgpt.com) → HTTP 401

A working v1 Underwriter key still receives HTTP 401 from the v2 and v3 OpenAPI routes.

Do not assume that v2 or v3 are public API versions. They may be internal or use another authentication boundary.

## API-key findings

There are at least two distinct Kita developer surfaces.

### Capture

Kita Capture lives in the portal and is marketed with REST and a Python SDK. The Capture portal also says developers can use Node, Python, or curl.

A key created through the Capture-facing portal did not authenticate against the Underwriter API.

The Underwriter API returned:

`{"message":"Invalid API key."}`

### Underwriter

A separate Underwriter key was created through the Underwriter console.

After using that key, this request succeeded:

`GET /api/v1/applications?limit=1`

Result:

`HTTP 200`

The response contained real demo application data.

This proves that the Underwriter API key and `/api/v1` base URL work. The OpenAPI problem is separate from general authentication.

Official docs reinforce the distinction in the MCP configuration:

- `KITA_UNDERWRITER_API_KEY` enables Underwriter tools.
- `KITA_API_KEY` enables Capture tools.

Our local project currently stores the working Underwriter key in `.env` as `KITA_API_KEY`. That variable name is only a local convention. Do not infer the product type from the environment-variable name. Inspect the key and API being called.

Never commit `.env` or print the key.

## Confirmed developer-experience issues

### 1. Broken OpenAPI link

The docs tell developers to fetch `/api/v1/openapi`.

The deployed route returns the application's not-found page instead.

### 2. Soft 404

The missing OpenAPI route returns HTTP 200 instead of HTTP 404.

This makes the failure harder for scripts, SDK generators, and CI jobs to detect.

### 3. Documentation drift

The public docs describe a machine-readable contract that cannot currently be retrieved from the documented location.

### 4. API-key product distinction is easy to miss

A valid Kita key created through the Capture surface does not work against Underwriter.

The user had to discover the separate Underwriter key flow after receiving `Invalid API key.`

### 5. Authentication errors give little guidance

Using the wrong Kita key type returns:

`Invalid API key.`

The response does not explain that another Kita product may have issued the key.

### 6. No first-party Underwriter TypeScript SDK found

Capture advertises a Python SDK.

The Underwriter documentation advertises REST, OpenAPI, and MCP. We have not found a first-party typed TypeScript SDK for the Underwriter API.

### 7. Public examples focus on Python and curl

The official `kita-api-examples` repository should be inspected and used as the behavioral reference for the TypeScript SDK.

The TypeScript implementation should follow existing workflows instead of inventing a new API model.

## Useful third-party reconstruction

API Evangelist maintains an independent reconstruction of Kita's API surface:

[API Evangelist Kita repository](https://github.com/api-evangelist/kita)

Its `openapi/` directory contains reconstructed OpenAPI 3.1 specifications.

Important: these files are not first-party Kita specifications.

API Evangelist states that it reconstructed them from:

- Kita's public documentation,
- `API.md` from `Kita-Technologies/kita-api-examples`,
- and documentation bundled in the official `kita-docs-mcp` npm package.

Use this repository as a cross-check and bootstrap source. Do not treat it as authoritative when it conflicts with Kita's live API or first-party documentation.

## Sources to inspect before implementing endpoints

Use these in this order:

1. Kita's current public documentation.
2. Kita's official `kita-api-examples` repository.
3. Documentation and code bundled with `kita-docs-mcp`.
4. The live `/api/v1` API using the working Underwriter key.
5. API Evangelist's reconstructed OpenAPI files as a secondary reference.

When two sources disagree, record the disagreement. Do not guess.
