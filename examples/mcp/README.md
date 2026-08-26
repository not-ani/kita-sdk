# Local stdio MCP example

[`mcp.json`](mcp.json) shows the shape of a local MCP client configuration. Replace the executable path with this checkout's absolute path. The `${KITA_API_KEY}` notation is illustrative: use the chosen client's environment/secret interpolation mechanism, or arrange for the MCP child process to inherit `KITA_API_KEY`. Do not commit a credential in this file. `KITA_API_BASE` points at the local mock and is optional for another compatible host.

The client starts `kita-underwriter-mcp` as a local stdio child process. There is no HTTP MCP endpoint or session service. Once connected, a client can issue individual calls such as:

```json
{"name":"create_application","arguments":{"borrowerName":"Northstar Coffee"}}
```

```json
{"name":"get_application","arguments":{"id":"app_123"}}
```

An upload uses canonical padded base64 plus metadata:

```json
{
  "name": "upload_document",
  "arguments": {
    "id": "app_123",
    "file": {
      "filename": "financials.csv",
      "contentType": "text/csv",
      "base64": "eWVhcixyZXZlbnVlCg=="
    }
  }
}
```

None of the tool arguments contain credentials. The MCP host or user decides when to call `get_operation` and how to orchestrate the eight independent tools.

For a runnable stdio call from this checkout, build the workspace, start the local mock with its documented placeholder credential, export the matching `KITA_API_KEY`, and run:

```sh
bun examples/mcp/call.ts
```

[`call.ts`](call.ts) starts the built MCP server as a child process over stdio, lists its eight tools, calls `create_application`, and prints the structured result. It passes the API key only in the child-process environment; the credential never enters the tool arguments.
