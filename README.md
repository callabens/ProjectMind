# ProjectMind

[![CI](https://github.com/callabens/ProjectMind/actions/workflows/ci.yml/badge.svg)](https://github.com/callabens/ProjectMind/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)

**Your agent writes code. ProjectMind checks the evidence.**

[Try the interactive trust gate demo](https://projectmind-tau.vercel.app/#demo) (no install required).

An open-source, local-first verification and project-intelligence layer for AI coding agents and human developers. No model API or cloud account is required.

**Intent → Change → Evidence → Verdict**

## Status: v0.1 development preview

The initial bootstrap has been recovered and hardened. This is a development preview, not a stable release. JS/TS scanning uses the TypeScript compiler AST, Python scanning uses Python 3 `ast`, and deterministic policies and structured test providers remain independent of any model.

Implemented:

- project detection, idempotent initialization, validated JSON contracts
- JS/TS functions, typed arrows, classes, methods, imports and reexports
- TypeScript `paths`/`baseUrl`, NodeNext JS-to-TS and local workspace import resolution, with explicit unresolved-import diagnostics
- conservative file-level change and reverse-import impact analysis
- deterministic Project Constitution enforcement for dependency boundaries and sensitive paths
- explicit requirement-to-command-and-test evidence bindings
- optional LCOV-backed source coverage bindings for reviewed requirement paths
- deterministic read-only binding suggestions with explicit heuristic reasons
- base-ref-aware binding suggestions for committed branch and PR changes
- read-only `projectmind doctor` and MCP diagnostics for configuration and binding gaps
- fresh, single-run evidence tied to Git HEAD and repository content
- timeouts, bounded logs, fail-closed verification and JSON ProofPacks
- official MCP SDK stdio and Streamable HTTP servers, with remote execution and mutations disabled by default
- reusable generic MCP compatibility pilot and tested Claude Code project configuration
- GitHub Action with an explicit trust gate, check result, summary and artifact
- token-separated GitHub PR comments with a requirement-by-requirement status table
- self-hosted repository pilot: ProjectMind verifies its own reviewed trust-boundary intent in CI
- development packaging and CI on Node 22 / 24
- deterministic local Engineering Memory retrieval for decisions, constraints and incidents

`VERIFIED` means the declared checks ran successfully for the recorded repository state. It does not mean arbitrary natural-language requirements were mathematically proved, the software is bug-free, or a malicious author could not forge a local artifact. Read [verification semantics](docs/VERIFICATION.md).

## Development setup

Requires Node 22.18+ and pnpm 11.25.0.

```bash
pnpm install --frozen-lockfile
pnpm validate
pnpm pack:check
node scripts/package-smoke.mjs ../projectmind-preview.tgz
pnpm pack:repro
pnpm projectmind verify
```

## Try it on your repository

Install the development preview from npm:

```bash
npm install --global @callabens/projectmind@next
projectmind --help
```

The version-only `projectmind --version` flag requires `0.1.0-dev.4` or newer. Check which version npm currently serves with `npm view @callabens/projectmind@next version`.

Run the source CLI by absolute path from the root of a trusted Git repository with at least one commit. `init` detects package scripts but does not execute them.

For a non-executing guided start, initialize, scan and create a reviewed template intent in one command:

```bash
projectmind quickstart --template api-contract --title "Keep payments API compatible"
```

Quickstart never runs project commands and refuses to replace an existing active intent.

```bash
node /path/to/ProjectMind/apps/cli/src/index.ts init
node /path/to/ProjectMind/apps/cli/src/index.ts intent templates
node /path/to/ProjectMind/apps/cli/src/index.ts intent create --template authentication-regression
node /path/to/ProjectMind/apps/cli/src/index.ts intent create "Keep login working" --require "Login succeeds"
node /path/to/ProjectMind/apps/cli/src/index.ts verify
# NOT_VERIFIED: REQ-1 has no explicit evidence binding; exit 2
node /path/to/ProjectMind/apps/cli/src/index.ts intent bind REQ-1 \
  --command "node --test --test-reporter=junit tests/login.test.js" \
  --test "login succeeds"
node /path/to/ProjectMind/apps/cli/src/index.ts verify
```

Review `.projectmind/config.json` before execution. For Node’s built-in test runner, `init` creates a `node-test-junit` command automatically. Python projects receive a `pytest-junit` command that writes its report under derived runtime state. Bind each test requirement to that exact configured command and one or more exact testcase names. Generic test commands cannot prove a test requirement.

Use `changes --base <git-ref>` for committed changes against a fetched ref. Without `--base`, the default is working-tree changes against HEAD. ProjectMind reconstructs deleted JS/TS symbols from the comparison commit and reports them separately from symbols present in changed files.

For a runnable example, see [examples/basic-ts](examples/basic-ts/README.md). The regression suite exercises missing evidence → targeted test added → VERIFIED → failing behavior → NOT_VERIFIED.

Run `projectmind demo --pace 900` from the installed package, or `pnpm demo -- --pace 900` from a source checkout, for the deterministic recording flow: an unbound passing test fails closed, an exact binding verifies, and a real regression returns the verdict to `NOT_VERIFIED`. See the [demo recording guide](docs/DEMO.md).

The completed 21-second trust-gate recording follows the same deterministic `NOT_VERIFIED → VERIFIED → NOT_VERIFIED` flow. Publishing the binary as a GitHub-hosted attachment remains a release task.

Free-form claims can carry explicit evidence, intent, and requirement links. `projectmind claim report` reports their historical linkage strength without treating claim text as evidence or changing verification state.

## MCP and CI

- [Claude Code setup](integrations/claude-code/README.md)
- [Codex setup](integrations/codex/README.md)
- [Cursor setup](integrations/cursor/README.md)
- [VS Code / GitHub Copilot setup](integrations/vscode/README.md)

Validate any generated client configuration without launching it: `projectmind integration check <claude-code|codex|cursor|vscode>`. The check fails closed on missing, malformed, drifted, execution-enabled, or PATH-unresolvable settings. It never launches the configured command.
With `0.1.0-dev.4` or newer, use `projectmind integration check all` to summarize every supported client at once. Unconfigured editors are reported as `NOT_CONFIGURED`; configured clients still fail closed on unsafe or broken settings.
- [Online MCP / Claude custom connector](docs/ONLINE_MCP.md)
- [Generic MCP setup](integrations/generic-mcp/README.md)
- [GitHub Action setup](integrations/github-action/README.md)
- [Provider SDK v1](docs/PROVIDERS.md)
- [Engineering Memory Lite](docs/MEMORY.md)

Use `projectmind_get_overview` as the first read-only MCP call when an agent needs the project, active intent, and historical verification state together. The MCP server exposes `projectmind_request_verification`, never a status-setting tool. Execution requires an operator to enable `PROJECTMIND_ALLOW_EXECUTION=1` at server startup. The HTTP transport is read-only by default and requires a bearer token before remote execution or repository mutations can be enabled.

## Self-hosted pilot

This repository checks in its reviewed [ProjectMind configuration](.projectmind/config.json), [Constitution](.projectmind/constitution.json), and [trust-boundary intent](.projectmind/intents/PM-0001.json). CI runs ProjectMind against those contracts and uploads the resulting historical ProofPack. See [self-hosting notes](docs/SELF-HOSTING.md).

The released npm preview was also exercised against a pinned revision of the independent public `broofa/airjs` repository. The [sanitized pilot record](docs/pilots/AIRJS.md) documents initialization, an honest unbound `NOT_VERIFIED` result, the explicit testcase binding, the resulting `VERIFIED` ProofPack lineage, and the product gap found during the run.

The hosted read-only transport was exercised through a real Claude Web custom connector session. The [sanitized Claude Web pilot](docs/pilots/CLAUDE_WEB.md) records tool discovery, safe reads, blocked execution and the absence of a fabricated verdict.

## Principles

Local first · Model agnostic · Deterministic core · AI optional · Evidence > claims · No self-verification API · Git native · Open formats · Extensible · Secure by default

See [architecture](docs/ARCHITECTURE.md), [Project Constitution](docs/CONSTITUTION.md), [platform support](docs/PLATFORMS.md), [roadmap](ROADMAP.md), [contributing](CONTRIBUTING.md), and [security policy](SECURITY.md).

Maintainers tracking the Claude for Open Source milestone should use the [eligibility and application readiness record](docs/CLAUDE_OSS_READINESS.md). It separates completed product work from the program's externally measured eligibility thresholds.

Maintainers preparing a package release should follow the fail-closed [release readiness guide](docs/RELEASING.md). The distribution name is not considered confirmed until the intended npm maintainer account controls it.

## ProofPack format

ProjectMind validates each generated ProofPack against its versioned runtime contract before writing it. Non-TypeScript consumers can use the checked-in [ProofPack v1 JSON Schema](schemas/proofpack-v1.schema.json) and [compatibility fixture](fixtures/proofpack-v1/valid.json). Cross-object lineage checks remain enforced by ProjectMind’s runtime validator.

Validate an external ProofPack, including ProjectMind's cross-object lineage checks:

```bash
projectmind proof validate proof.json
projectmind proof validate proof.json --json
```

Compare two validated ProofPacks to see verdict and requirement-level changes:

```bash
projectmind proof diff before.json after.json
projectmind proof diff before.json after.json --json
```

Inspect validated local ProofPack history without opening artifact files manually:

```bash
projectmind proof history
projectmind proof history --intent PM-0001 --limit 10 --json
```

Include a bounded regression/improvement table in a safe PR comment by supplying the previous validated artifact:

```bash
projectmind report pr-comment current.json --previous previous.json
```

Start a standalone Provider SDK v1 package without copying boilerplate by hand:

```bash
projectmind provider scaffold eslint-policy --id com.example.eslint-policy
```

The scaffold never overwrites an existing directory and keeps provider authority limited to validated command definitions.
