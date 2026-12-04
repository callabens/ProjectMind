import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const cli = resolve("apps/cli/src/index.ts");
const invoke = (root: string, ...args: string[]) =>
  spawnSync(process.execPath, ["--experimental-strip-types", cli, ...args], { cwd: root, encoding: "utf8" });

test("verify --json reports fresh passing and failing verdicts without mixing in command output", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "projectmind-verify-json-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "tests"));
  await writeFile(join(root, ".gitignore"), ".projectmind/\n");
  await writeFile(join(root, "package.json"), JSON.stringify({
    name: "verify-json-fixture", type: "module", scripts: { test: "node --test tests/check.test.js" },
  }));
  const testPath = join(root, "tests/check.test.js");
  const source = (passes: boolean) => `import test from "node:test";
import assert from "node:assert/strict";
test("sample behavior", () => { console.log("fixture-command-output"); assert.equal(${passes}, true); });\n`;
  await writeFile(testPath, source(true));
  for (const args of [["init", "-q"], ["add", "."], ["-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "fixture"]]) {
    const git = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.equal(git.status, 0, git.stderr);
  }

  for (const args of [["init"], ["intent", "create", "Sample behavior", "--require", "sample behavior"]]) {
    const setup = invoke(root, ...args);
    assert.equal(setup.status, 0, setup.stderr);
  }
  const config = JSON.parse(await readFile(join(root, ".projectmind/config.json"), "utf8")) as {
    verification: { commands: Array<{ provider?: string; command: string }> };
  };
  const command = config.verification.commands.find(({ provider }) => provider === "node-test-junit")?.command;
  assert.ok(command);
  const bind = invoke(root, "intent", "bind", "REQ-1", "--command", command, "--test", "sample behavior");
  assert.equal(bind.status, 0, bind.stderr);

  const run = async (status: string, requirementStatus: string, exit: number) => {
    const result = invoke(root, "verify", "--json");
    assert.equal(result.status, exit, result.stderr);
    const output = JSON.parse(result.stdout);
    const pack = JSON.parse(await readFile(join(root, ".projectmind/latest-proof.json"), "utf8"));
    assert.deepEqual(output, {
      version: 1, intentId: "PM-0001", proofId: pack.id, status,
      requirements: [{ requirementId: "REQ-1", status: requirementStatus }],
    });
    assert.equal(output.status, pack.verification.status);
    assert.doesNotMatch(result.stdout, /fixture-command-output/);
    return output.proofId;
  };
  const first = await run("VERIFIED", "VERIFIED", 0);
  await writeFile(testPath, source(false));
  assert.notEqual(await run("NOT_VERIFIED", "FAILED", 2), first);

  const error = invoke(root, "verify", "PM-9999", "--json");
  assert.equal(error.status, 1);
  assert.equal(error.stdout, "");
  assert.match(error.stderr, /ProjectMind error:/);
});
