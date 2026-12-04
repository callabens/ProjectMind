import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { promisify } from "node:util";

const exec = promisify(execFile);
const cli = resolve("apps/cli/src/index.ts");
const fixture = resolve("fixtures/proofpack-v1/valid.json");

test("proof validate emits a stable machine-readable summary", async () => {
  const { stdout } = await exec(process.execPath, ["--experimental-strip-types", cli, "proof", "validate", fixture, "--json"]);
  const result = JSON.parse(stdout) as Record<string, unknown>;
  assert.deepEqual(result, {
    valid: true,
    version: 1,
    proofId: "proof_111111111111111111111111",
    project: "auth-demo",
    intentId: "PM-0001",
    status: "VERIFIED",
    commit: "1111111111111111111111111111111111111111",
    createdAt: "2026-10-02T10:00:02.000Z",
    requirements: 1,
    evidence: 1,
  });
});

test("proof validate fails closed for malformed external artifacts", async () => {
  const root = await mkdtemp(join(tmpdir(), "projectmind-proof-validate-"));
  const forged = join(root, "forged.json");
  await writeFile(forged, JSON.stringify({ verification: { status: "VERIFIED" } }));
  await assert.rejects(exec(process.execPath, ["--experimental-strip-types", cli, "proof", "validate", forged]), (error: unknown) => {
    assert.match(String((error as { stderr?: string }).stderr), /ProjectMind error:/);
    return true;
  });
});

test("proof show inspects a selected historical artifact without running checks", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "projectmind-proof-show-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const directory = join(root, ".projectmind", "proofs");
  await mkdir(directory, { recursive: true });
  const stored = await readFile(fixture, "utf8");
  const proofId = "proof_111111111111111111111111";
  await writeFile(join(directory, "saved.json"), stored);
  const args = ["--experimental-strip-types", cli, "proof", "show"];
  const { stdout } = await exec(process.execPath, [...args, proofId, "--json"], { cwd: root });
  assert.deepEqual(JSON.parse(stdout), {
    version: 1, historical: true, proofId, project: "auth-demo", intentId: "PM-0001",
    createdAt: "2026-10-02T10:00:02.000Z", commit: "1111111111111111111111111111111111111111",
    recordedVerdict: "VERIFIED",
    requirements: [{ requirementId: "REQ-1", status: "VERIFIED", evidenceCount: 1 }],
  });
  const text = await exec(process.execPath, [...args, proofId], { cwd: root });
  assert.match(text.stdout, /No checks ran and repository freshness was not evaluated/);
  await assert.rejects(exec(process.execPath, [...args, "proof_222222222222222222222222"], { cwd: root }), /not found/);
  await assert.rejects(exec(process.execPath, [...args, "saved.json"], { cwd: root }), /Expected a ProofPack id/);
  await writeFile(join(directory, "duplicate.json"), stored);
  await assert.rejects(exec(process.execPath, [...args, proofId], { cwd: root }), /ambiguous/);
});
