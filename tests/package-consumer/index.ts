import { runCli } from "@kita-lab/cli";
import { compileOpenApi, compilerVersion } from "@kita-lab/compiler";
import { createMcpServer } from "@kita-lab/mcp";
import { Underwriter, type Application } from "@kita-lab/sdk";

const client = new Underwriter({ apiKey: "explicit-consumer-key" });
const application: Promise<Application> = client.createApplication({
  borrowerName: "Package Consumer",
});
const model = compileOpenApi({ openapi: "3.1.0", info: {}, paths: {} });
const server = createMcpServer({ apiKey: "explicit-consumer-key" });

void application;
void compilerVersion;
void model;
void runCli;
void server;
