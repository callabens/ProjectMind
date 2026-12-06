# What ProjectMind verifies

`VERIFIED` means all configured required checks and explicitly bound requirement checks succeeded in one fresh execution against the recorded repository state.

A general passing test suite does not automatically verify every requirement. Each requirement starts unbound. A maintainer declares a relevant command and binds it; the verifier checks that exact command, its kind, exit status, run id and repository fingerprint.

```json
{
  "id": "REQ-1",
  "statement": "Blank user is rejected",
  "critical": true,
  "evidenceKinds": ["test"],
  "evidenceCommands": ["node --test --test-reporter=junit tests/blank-user.test.js"],
  "evidenceTests": ["blank user is rejected"]
}
```

Declare that command in `.projectmind/config.json` as well:

```json
{
  "kind": "test",
  "command": "node --test --test-reporter=junit tests/blank-user.test.js",
  "required": true,
  "provider": "node-test-junit",
  "timeoutMs": 60000
}
```

The Node and pytest providers parse JUnit XML, reject zero-test and all-skipped runs, and require each bound exact testcase name to resolve to one passing case. Missing, duplicate, skipped, failed, or unrelated names do not verify the requirement. Python projects write pytest output to `.projectmind/runtime/pytest-junit.xml`; the old report is removed before every run so a failed command cannot reuse it. The operator still reviews test relevance and strength. ProjectMind does not interpret arbitrary prose, verify assertion coverage, or establish that author-written tests are independent. Other runners remain generic checks until they receive a structured provider.

`projectmind intent suggest [requirement-id]` reduces binding discovery work without weakening this rule. It scans literal Node `test`/`it` names and Python `test_*` functions, configured structured providers, requirement tokens, changed/affected files, and heuristic `TESTED_BY` edges. Pass `--base <git-ref>` to include committed branch or PR changes relative to a reviewed base; without it, change-aware reasons describe only the working tree. Results are deterministically ranked and include machine-readable reasons. A suggestion is not evidence, never changes the intent, and must still be accepted explicitly with `intent bind`.

`projectmind doctor` and the read-only `projectmind_doctor` MCP tool are setup diagnostics. They report invalid or missing configuration, absent required commands, unavailable structured test providers, missing active intents, unbound requirements, undeclared bound commands, and missing exact testcase names. `READY` describes configuration health only; it is not a verification verdict and does not inspect or refresh evidence.

The read-only `projectmind_get_changed_symbols` MCP tool accepts an optional `base` Git ref. Supplying a reviewed target-branch ref includes committed branch changes and reverse-import impact; omitting it reports only working-tree changes. The ref is resolved by Git without shell interpolation, and option-shaped refs are rejected.

Python files are parsed with the installed Python 3 `ast` module. Local absolute and relative imports become graph edges; missing modules remain unresolved and therefore fail closed under applicable Constitution dependency rules. Python 3 is required when `.py` files are included in a scan.

## Optional coverage bindings

A structured test command may declare a repository-relative LCOV output path:

```json
{
  "kind": "test",
  "command": "npm run test:coverage:junit",
  "required": true,
  "provider": "node-test-junit",
  "coveragePath": ".projectmind/runtime/lcov.info"
}
```

Bind reviewed source paths explicitly with `projectmind intent bind REQ-1 --command "npm run test:coverage:junit" --test "login succeeds" --covers src/auth.ts`. Coverage reports are restricted to `.projectmind/runtime/`, where ProjectMind safely removes the old report before execution. The fresh command must recreate it, and every bound path must contain at least one executed line. Missing, empty, malformed, outside-repository, unrelated, or zero-hit coverage fails closed.

Coverage is command-level, not per-testcase. It proves that the bound command executed lines in a reviewed file during the same fresh run; it does not prove that the named testcase alone executed those lines or that its assertions are strong enough. Exact testcase binding and human relevance review remain required.

## Refusal cases

- no intent requirements or no required commands
- unbound requirement, undeclared command, absent evidence kind, or absent structured test name
- failed/timed-out/output-limited command, malformed test report, zero tests, or all tests skipped
- evidence from multiple runs or another repository state
- repository mutation during execution
- invalid JSON contract or unsafe intent id (setup error, exit 1)
- Project Constitution dependency violation or sensitive-path change without its required fresh evidence kinds

## Automation output

With `0.1.0-dev.4` or newer, use `projectmind verify --json` to run fresh verification and emit one JSON summary on stdout for CI or other tooling. Version 1 includes `version`, `intentId`, `proofId`, the overall `status`, and a `requirements` array containing each `requirementId` and its `status`. It does not include command output, raw evidence, or filesystem paths. The normal ProofPack is still saved.

Exit codes are unchanged: `0` for `VERIFIED`, `2` for any other completed verdict, and `1` for setup or runtime errors (stderr, no JSON on stdout). Treat only exit code `0` as success.

## Historical evidence

Stored ProofPacks are historical artifacts. The CLI does not accept them as current execution evidence. The MCP evidence reader does not refresh a saved verdict.

`projectmind proof status [--json]` and `projectmind_get_verification_status` validate the latest historical ProofPack and compare its recorded repository fingerprint with the current repository state. They report `NOT_AVAILABLE`, `INVALID_ARTIFACT`, `STALE`, or `MATCHING_REPOSITORY_STATE`; even the matching state remains a recorded historical verdict and does not execute checks or issue a new verdict. The CLI exits with status 2 unless the repository state matches, making missing, malformed, and stale history visible in scripts without treating the recorded verdict itself as a new verification run.

`projectmind proof feedback [--json]` and `projectmind_get_verification_feedback` turn that historical artifact into compact agent-readable remediation data: requirement states and statements, required-command states, recorded reasons, and one deterministic next action. Feedback remains historical context rather than evidence. The CLI succeeds only for a matching repository state with a recorded `VERIFIED` verdict.

`projectmind proof history` and the read-only `projectmind_list_proof_history` MCP tool list validated historical ProofPack metadata. Both support an intent filter and a bounded limit; the MCP response omits local artifact paths. `projectmind_diff_proof_history` compares two managed historical artifacts by validated proof id. The MCP tools read only ProjectMind's managed proof directory and never accept an arbitrary file path. Listing or comparing history does not execute checks, compare repository freshness, or refresh a verdict.

With `0.1.0-dev.4` or newer, use `projectmind proof show <proof-id> [--json]` to inspect one entry from `projectmind proof history` by ID. It reports the recorded verdict, commit, and each requirement’s status and evidence count without printing raw logs or file paths. Listing an artifact does not check freshness or run verification; use `proof status` for latest-artifact freshness or `verify` for a fresh run. Exit 0 means the artifact was read and validated, not that its recorded verdict was `VERIFIED`.

Claims remain `UNPROVEN` data and are never verification inputs. `claim report` classifies only explicit links as `DECLARED_ONLY`, `EVIDENCE_LINKED`, or `VERIFIED_REQUIREMENT_LINKED`. The strongest level means that every referenced evidence record is passing and belongs to the named verified requirement in the latest historical ProofPack; it does not establish that the free-form claim text is true and never updates a verdict.

## Trust boundary

An agent cannot directly set a verdict through MCP. Removing a `mark_verified` tool alone does not make the system tamper-proof. Anyone with write access to tests/config/source or the artifact directory can weaken checks or forge unsigned JSON. A separately trusted CI runner and reviewed checks provide operational separation; signed provenance is out of scope until a later roadmap.

`preserve` and `outOfScope` remain declarations. Architecture enforcement comes only from the reviewed `.projectmind/constitution.json` contract. Dependency rules use resolved graph import edges; sensitive-path rules require fresh passing evidence kinds when matching files change. The graph's TESTED_BY filename links remain heuristic and are not evidence.

No authentication or secret handling guarantees should be inferred from a passing ProjectMind check. The runner inherits the operator's environment, executes trusted repository shell commands, and provides no sandbox/network isolation. Linux/macOS process groups and Windows process trees are terminated on timeout; descendant cleanup is covered by the platform lifecycle suite but is not a security sandbox against hostile processes.

## ProofPack

A version-1 JSON artifact includes `projectMindVersion`, `scope: declared-command-checks`, intent/bindings, Git HEAD, changed files, recorded commands and logs, run id, before/after fingerprints and computed verdict. It is unsigned. Review logs before sharing: repository tests can print sensitive data.

## ProofPack v1 compatibility

The runtime source of truth is `proofPackSchema` in `packages/core/src/schema.ts`. Every ProofPack is validated before it is written. The generated public [JSON Schema](../schemas/proofpack-v1.schema.json) is checked into the repository for non-TypeScript consumers, and CI regenerates it to detect drift.

`version: 1` accepts backward-compatible additions only after the runtime schema, public schema, fixture, and documentation are updated together. Removing or changing a required field, identifier format, enum meaning, or verification invariant requires a new format version. `projectMindVersion` records the producing implementation and does not replace the format version.

The optional `coveragePath`, `coveragePaths`, and `coverageSummary` fields are backward-compatible v1 additions. Older v1 artifacts without coverage remain valid unless their intent explicitly requires coverage paths.

The fixture under `fixtures/proofpack-v1/valid.json` is a compatibility contract. A VERIFIED v1 pack must cover every intent requirement, reference evidence contained in the pack, contain passing required checks, and bind evidence to one run and repository state. JSON Schema validates portable structure; runtime validation also enforces cross-object relationships that JSON Schema cannot fully express.
