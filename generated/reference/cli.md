<!-- Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit. -->

# Generated CLI reference

The process requires `KITA_API_KEY` and optionally reads `KITA_API_BASE`. There is no credential argument. Successful commands write JSON to standard output and exit zero. Failures write a `{ code, message }` JSON value to standard error and exit nonzero.

## `create-application`

Creates an application for a named borrower.

```text
kita-underwriter create-application [--input <path>]
```

- Positional arguments: none.
- Structured input: `ApplicationCreateRequest` JSON from `--input <path>`, or from standard input when `--input` is omitted.
- Output: unwrapped `Application` as one JSON value on standard output.

## `get-application`

Retrieves an application by identifier.

```text
kita-underwriter get-application <id>
```

- Positional arguments: `id`.
- Structured input: none.
- Output: unwrapped `Application` as one JSON value on standard output.

## `start-assessment`

Starts a durable assessment for an application with an uploaded document.

```text
kita-underwriter start-assessment <id>
```

- Positional arguments: `id`.
- Structured input: none.
- Output: unwrapped `Operation` as one JSON value on standard output.

## `get-credit-picture`

Retrieves the deterministic credit picture after assessment succeeds.

```text
kita-underwriter get-credit-picture <id>
```

- Positional arguments: `id`.
- Structured input: none.
- Output: unwrapped `CreditPicture` as one JSON value on standard output.

## `upload-document`

Attaches one financial document to an existing application.

```text
kita-underwriter upload-document <id> <file-path>
```

- Positional arguments: `id`, `file-path`.
- Structured input: none.
- Output: unwrapped `Document` as one JSON value on standard output.

## `get-memo`

Retrieves the deterministic credit memo after generation succeeds.

```text
kita-underwriter get-memo <id>
```

- Positional arguments: `id`.
- Structured input: none.
- Output: unwrapped `CreditMemo` as one JSON value on standard output.

## `generate-memo`

Starts durable memo generation after the credit picture is ready.

```text
kita-underwriter generate-memo <id>
```

- Positional arguments: `id`.
- Structured input: none.
- Output: unwrapped `Operation` as one JSON value on standard output.

## `get-operation`

Retrieves the current state of a durable operation.

```text
kita-underwriter get-operation <id>
```

- Positional arguments: `id`.
- Structured input: none.
- Output: unwrapped `Operation` as one JSON value on standard output.
