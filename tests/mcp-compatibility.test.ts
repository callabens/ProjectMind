import { PROJECTMIND_VERSION } from "../packages/core/src/index.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { initializeProject } from "../packages/core/src/project.ts";
import { createIntent } from "../packages/intent/src/index.ts";
import { createMcpHttpServer } from "../packages/mcp/src/index.ts";

const exec = promisify(execFile);
const cli = resolve("apps/cli/src/index.ts");

test("generic stdio and Claude-style project-root pilots negotiate and expose the safe contract", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "pm-mcp-pilot-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "src"));
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "mcp-pilot", type: "module" }));
  await writeFile(join(root, "src", "index.ts"), "export const value = 1;\n");
  await exec("git", ["init", "-q"], { cwd: root });
  await exec("git", ["add", "."], { cwd: root });
  await exec("git", ["-c", "user.name=ProjectMind Pilot", "-c", "user.email=pilot@example.com", "commit", "-qm", "fixture"], { cwd: root });
  const base = (await exec("git", ["rev-parse", "HEAD"], { cwd: root })).stdout.trim();
  await initializeProject(root);
  await createIntent(root, "MCP compatibility", ["Safe context is readable"], [], []);
  await writeFile(join(root, "src", "index.ts"), "export const value = 2;\n");
  await exec("git", ["add", "src/index.ts"], { cwd: root });
  await exec("git", ["-c", "user.name=ProjectMind Pilot", "-c", "user.email=pilot@example.com", "commit", "-qm", "committed change"], { cwd: root });

  const client = new Client({ name: "generic-mcp-pilot", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cli, "mcp"],
    cwd: resolve("."),
    env: {
      ...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string")),
      CLAUDE_PROJECT_DIR: root,
      PROJECTMIND_ALLOW_EXECUTION: "0",
    },
  });
  t.after(() => client.close());
  await client.connect(transport);
  assert.deepEqual(client.getServerVersion(), { name: "projectmind", version: PROJECTMIND_VERSION });
  assert.equal(client.getServerCapabilities()?.tools?.listChanged, true);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((item) => item.name).sort(), [
    "projectmind_diff_proof_history",
    "projectmind_doctor",
    "projectmind_get_changed_symbols",
    "projectmind_get_claim_report",
    "projectmind_get_constraints",
    "projectmind_get_evidence",
    "projectmind_get_intent",
    "projectmind_get_overview",
    "projectmind_get_project_context",
    "projectmind_get_verification_feedback",
    "projectmind_get_verification_status",
    "projectmind_list_proof_history",
    "projectmind_record_claim",
    "projectmind_record_decision",
    "projectmind_request_verification",
    "projectmind_search_memory",
    "projectmind_suggest_bindings",
  ]);
  assert.ok(tools.every((item) => item.inputSchema.type === "object"));
  const context = await client.callTool({ name: "projectmind_get_project_context", arguments: {} });
  assert.match(JSON.stringify(context.content), /mcp-pilot/);
  const overview = await client.callTool({ name: "projectmind_get_overview", arguments: {} });
  assert.match(JSON.stringify(overview.content), /MCP compatibility/);
  assert.match(JSON.stringify(overview.content), /NOT_AVAILABLE/);
  const diagnosis = await client.callTool({ name: "projectmind_doctor", arguments: {} });
  assert.match(JSON.stringify(diagnosis.content), /NEEDS_ATTENTION/);
  assert.match(JSON.stringify(diagnosis.content), /UNBOUND_REQUIREMENT/);
  const intent = await client.callTool({ name: "projectmind_get_intent", arguments: {} });
  assert.match(JSON.stringify(intent.content), /MCP compatibility/);
  const changes = await client.callTool({ name: "projectmind_get_changed_symbols", arguments: { base } });
  assert.match(JSON.stringify(changes.content), /src\/index\.ts/);
  const history = await client.callTool({ name: "projectmind_list_proof_history", arguments: { intentId: "PM-0001", limit: 10 } });
  assert.deepEqual(JSON.parse((history as { content: Array<{ text: string }> }).content[0]!.text), []);
  const invalidHistory = await client.callTool({ name: "projectmind_list_proof_history", arguments: { limit: 0 } });
  assert.equal(invalidHistory.isError, true);
  const missingDiff = await client.callTool({ name: "projectmind_diff_proof_history", arguments: {
    beforeProofId: "proof_111111111111111111111111",
    afterProofId: "proof_222222222222222222222222",
  } });
  assert.equal(missingDiff.isError, true);
  const feedback = await client.callTool({ name: "projectmind_get_verification_feedback", arguments: {} });
  assert.match(JSON.stringify(feedback.content), /first ProofPack/);
  const blocked = await client.callTool({ name: "projectmind_request_verification", arguments: {} });
  assert.equal(blocked.isError, true);
  await client.callTool({ name: "projectmind_record_decision", arguments: { text: "Keep MCP execution disabled by default" } });
  const memory = await client.callTool({ name: "projectmind_search_memory", arguments: { query: "execution disabled", type: "decision" } });
  assert.match(JSON.stringify(memory.content), /Keep MCP execution disabled by default/);
});

test("Claude Code project MCP example is explicit stdio with execution disabled", async () => {
  const parsed = JSON.parse(await readFile(resolve("integrations/claude-code/project.mcp.example.json"), "utf8"));
  assert.deepEqual(parsed, {
    mcpServers: {
      projectmind: {
        type: "stdio",
        command: "projectmind",
        args: ["mcp"],
        env: { PROJECTMIND_ALLOW_EXECUTION: "0" },
        timeout: 600000,
      },
    },
  });
});

test("Streamable HTTP MCP supports authenticated remote clients", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "pm-http-mcp-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "src"));
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "http-mcp-pilot", type: "module" }));
  await writeFile(join(root, "src", "index.ts"), "export const value = 1;\n");
  await initializeProject(root);
  await createIntent(root, "HTTP MCP compatibility", ["Remote context is readable"], [], []);

  const httpServer = createMcpHttpServer(root, { authToken: "test-secret", allowMutations: false });
  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve())));
  const address = httpServer.address();
  assert.ok(address && typeof address === "object");
  const base = `http://127.0.0.1:${address.port}`;
  assert.equal((await fetch(`${base}/health`)).status, 200);
  assert.equal((await fetch(`${base}/mcp`, { method: "POST" })).status, 401);

  const client = new Client({ name: "http-mcp-pilot", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
    requestInit: { headers: { authorization: "Bearer test-secret" } },
  });
  t.after(() => client.close());
  await client.connect(transport as unknown as Parameters<Client["connect"]>[0]);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((item) => item.name).sort(), [
    "projectmind_diff_proof_history",
    "projectmind_doctor",
    "projectmind_get_changed_symbols",
    "projectmind_get_claim_report",
    "projectmind_get_constraints",
    "projectmind_get_evidence",
    "projectmind_get_intent",
    "projectmind_get_overview",
    "projectmind_get_project_context",
    "projectmind_get_verification_feedback",
    "projectmind_get_verification_status",
    "projectmind_list_proof_history",
    "projectmind_search_memory",
    "projectmind_suggest_bindings",
  ]);
  assert.ok(tools.every((item) => item.annotations?.readOnlyHint === true));
  const context = await client.callTool({ name: "projectmind_get_project_context", arguments: {} });
  assert.match(JSON.stringify(context.content), /http-mcp-pilot/);
  const overview = await client.callTool({ name: "projectmind_get_overview", arguments: {} });
  assert.match(JSON.stringify(overview.content), /http-mcp-pilot/);
  assert.match(JSON.stringify(overview.content), /NOT_AVAILABLE/);
  const diagnosis = await client.callTool({ name: "projectmind_doctor", arguments: {} });
  assert.match(JSON.stringify(diagnosis.content), /UNBOUND_REQUIREMENT/);
  const evidence = await client.callTool({ name: "projectmind_get_evidence", arguments: {} });
  assert.match(JSON.stringify(evidence.content), /NOT_AVAILABLE/);
  const status = await client.callTool({ name: "projectmind_get_verification_status", arguments: {} });
  assert.match(JSON.stringify(status.content), /NOT_AVAILABLE/);
  const feedback = await client.callTool({ name: "projectmind_get_verification_feedback", arguments: {} });
  assert.match(JSON.stringify(feedback.content), /first ProofPack/);
  const history = await client.callTool({ name: "projectmind_list_proof_history", arguments: {} });
  assert.deepEqual(JSON.parse((history as { content: Array<{ text: string }> }).content[0]!.text), []);
});
