# 04: Upload documents through every adapter

**What to build:** Allow a caller to attach one financial document to an application through multipart HTTP, the Node SDK, the CLI, and MCP. Each adapter presents the binary input natural to its environment while sharing one generated operation and one document result.

**Blocked by:** 02: Generate the create-application tracer bullet.

**Status:** ready-for-agent

- [ ] FastAPI accepts exactly one required multipart file for an existing application.
- [ ] A successful upload returns HTTP 201 with an enveloped document containing its identifier, application identifier, filename, content type, and constrained uploaded status.
- [ ] Uploading to a missing application returns the shared not-found error.
- [ ] The exported contract represents the multipart file as a required binary field within the supported compiler subset.
- [ ] The compiler emits the multipart operation without adding filesystem behavior to the SDK.
- [ ] The generated SDK exposes a flat upload method with positional application identifier and file value followed by optional request options.
- [ ] The generated CLI accepts the application identifier and local file path positionally, reads the file in the CLI adapter, and emits the unwrapped document as JSON.
- [ ] The generated MCP tool uses one documented deterministic binary representation containing filename, content type, and base64 content, then adapts it to the SDK file input.
- [ ] Invalid or missing binary inputs fail before an HTTP request in CLI and MCP adapters.
- [ ] Integration tests verify multipart field name, filename, content type, bytes, envelope unwrapping, and error behavior through public interfaces.

