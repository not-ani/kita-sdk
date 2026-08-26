<!-- Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit. -->

# Generated SDK reference

Construct `Underwriter` with an explicit `apiKey`; `baseUrl` and an injected `fetch` are optional. The SDK reads no environment variables and owns only authentication, HTTP serialization, decoding, and envelope unwrapping.

For a declared non-success HTTP response, every method throws `UnderwriterError` with `status` and the parsed `{ code, message }` body. Native fetch and abort failures remain unchanged. No method retries, polls, caches, persists, or orchestrates another method.

## `createApplication`

Creates an application for a named borrower.

```ts
underwriter.createApplication(input: ApplicationCreateRequest, options?: RequestOptions): Promise<Application>
```

- Positional inputs: none.
- Request input: required `ApplicationCreateRequest` value.
- Request options: optional `RequestOptions` containing only `signal?: AbortSignal`.
- Return: unwrapped `Application`.

## `getApplication`

Retrieves an application by identifier.

```ts
underwriter.getApplication(id: string, options?: RequestOptions): Promise<Application>
```

- Positional inputs: `id`.
- Request input: none.
- Request options: optional `RequestOptions` containing only `signal?: AbortSignal`.
- Return: unwrapped `Application`.

## `startAssessment`

Starts a durable assessment for an application with an uploaded document.

```ts
underwriter.startAssessment(id: string, options?: RequestOptions): Promise<Operation>
```

- Positional inputs: `id`.
- Request input: none.
- Request options: optional `RequestOptions` containing only `signal?: AbortSignal`.
- Return: unwrapped `Operation`.

## `getCreditPicture`

Retrieves the deterministic credit picture after assessment succeeds.

```ts
underwriter.getCreditPicture(id: string, options?: RequestOptions): Promise<CreditPicture>
```

- Positional inputs: `id`.
- Request input: none.
- Request options: optional `RequestOptions` containing only `signal?: AbortSignal`.
- Return: unwrapped `CreditPicture`.

## `uploadDocument`

Attaches one financial document to an existing application.

```ts
underwriter.uploadDocument(id: string, file: FileInput, options?: RequestOptions): Promise<Document>
```

- Positional inputs: `id`.
- Request input: required `FileInput` value (`data`, `filename`, and `contentType`).
- Request options: optional `RequestOptions` containing only `signal?: AbortSignal`.
- Return: unwrapped `Document`.

## `getMemo`

Retrieves the deterministic credit memo after generation succeeds.

```ts
underwriter.getMemo(id: string, options?: RequestOptions): Promise<CreditMemo>
```

- Positional inputs: `id`.
- Request input: none.
- Request options: optional `RequestOptions` containing only `signal?: AbortSignal`.
- Return: unwrapped `CreditMemo`.

## `generateMemo`

Starts durable memo generation after the credit picture is ready.

```ts
underwriter.generateMemo(id: string, options?: RequestOptions): Promise<Operation>
```

- Positional inputs: `id`.
- Request input: none.
- Request options: optional `RequestOptions` containing only `signal?: AbortSignal`.
- Return: unwrapped `Operation`.

## `getOperation`

Retrieves the current state of a durable operation.

```ts
underwriter.getOperation(id: string, options?: RequestOptions): Promise<Operation>
```

- Positional inputs: `id`.
- Request input: none.
- Request options: optional `RequestOptions` containing only `signal?: AbortSignal`.
- Return: unwrapped `Operation`.
