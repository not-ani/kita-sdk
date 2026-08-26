# Complete CLI journey

Build the workspace, start the local mock with its documented placeholder credential, load the matching consumer credential into `KITA_API_KEY`, and run [`underwrite.sh`](underwrite.sh) from the repository root. The script requires `node` and `jq`.

The journey composes JSON through standard input and standard output: create application, upload a document, start and observe assessment, retrieve credit, start and observe memo generation, and retrieve the memo. The shell owns both polling loops. The API key is inherited from the process environment and is never placed in command arguments or history by the script.
