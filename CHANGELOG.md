# Changelog

## Unreleased — 0.1.0-dev.4 preview candidate

- Check all supported project-scoped MCP integrations with `projectmind integration check all`.
- Print the installed CLI version with `--version`, `-v`, or `version`.
- Emit a machine-readable verdict for a fresh run with `projectmind verify --json`.
- Inspect a saved ProofPack by ID with `projectmind proof show <proof-id> [--json]`.
- Exercise these commands from the npm-installed tarball in package CI.

## 0.1.0-dev.3

- Add `projectmind_get_overview` as the preferred read-only MCP entry point for project context, active intent and historical verification status.
- Add fail-closed `projectmind integration check` validation for Claude Code, Codex, Cursor and VS Code project configuration.
- Detect a missing `projectmind` executable on `PATH` without launching configured commands.

## 0.1.0-dev.2 — 2026-10-18

- Add deterministic `projectmind proof diff` text and JSON output for verdict and requirement transitions between validated ProofPacks.
- Add validated, filterable `projectmind proof history` output for local ProofPack timelines.
- Add optional previous-ProofPack regression and improvement summaries to bounded PR comments.
- Add `projectmind proof validate` for runtime and lineage validation of external ProofPack artifacts.
- Add a no-overwrite `provider scaffold` command for standalone Provider SDK v1 starter packages.
- Add deterministic authentication, API-contract and dependency-boundary intent templates with optional project-specific extensions.
- Add a non-executing `quickstart` flow that initializes, scans and creates a template intent without replacing active work.
- Recover the original local bootstrap and establish the public GitHub project.
- Replace regex JS/TS extraction with TypeScript AST scanning.
- Require explicit requirement-to-command evidence bindings.
- Add a runtime-validated ProofPack v1 contract, generated public JSON Schema, and compatibility fixture.
- Resolve TypeScript aliases, NodeNext references and local workspace imports; report unresolved imports explicitly.
- Reconstruct deleted JS/TS symbols from HEAD or an explicit base ref in change summaries and ProofPacks.
- Parse Node JUnit evidence and bind requirements to exact passing testcase names; reject empty, skipped, failed, duplicate, unrelated, or malformed reports.
- Bind evidence to one run, Git HEAD and repository content; refuse stale/mutating runs.
- Bound output and execution time, and isolate child commands from Node test-worker context.
- Validate contracts and intent ids; preserve config on repeated initialization.
- Use the official MCP SDK; require operator opt-in for execution.
- Add CI, lockfile, consumer packaging checks and a root composite Action.
- Publish a byte-reproducible preview tarball from CI and test both blocked and trusted Action paths.
- Test the CLI/core on Linux, macOS and Windows and document the narrower Action/package support boundary.
- Enforce a versioned Project Constitution with dependency-boundary and sensitive-path evidence rules.
- Add Python 3 AST scanning, local import resolution, unresolved-module diagnostics and structured pytest JUnit evidence. ProofPack v1 remains version 1; `pytest-junit` is an additive provider value and existing Node artifacts remain valid.
- Replace the unsafe pre-v1 provider placeholder with `projectmind.provider/v1`: providers contribute schema-validated commands while ProjectMind alone executes commands and creates evidence/verdicts. Add a packaged Git diff example provider.
- Add a reusable generic MCP stdio compatibility pilot, Claude-style `CLAUDE_PROJECT_DIR` root handling, server instructions, and a tested project-scoped Claude Code config example. An authenticated interactive Claude Code session remains an explicit pending pilot.
- Add the first real-repository pilot: checked-in configuration, Constitution and exact-test intent let ProjectMind verify its own trust boundaries in CI and publish the resulting ProofPack artifact.
- Add a fail-closed stable-release readiness check, publication checklist, complete npm metadata, package-name-independent smoke imports, and declaration-file-safe TypeScript scanning.
- Add a deterministic, network-free demo runner and tested recording storyboard for the complete `NOT_VERIFIED → VERIFIED → NOT_VERIFIED` trust-gate flow.
- Ship the trust-gate walkthrough as the packaged `projectmind demo` command.
- Add safe, no-overwrite MCP configuration generators for Claude Code, Codex, Cursor and VS Code/GitHub Copilot.
- Add Engineering Memory Lite with versioned local decision/constraint/incident records, deterministic ranked retrieval, CLI recall, and a read-only MCP search tool.
- Document trust limits and scope the roadmap to the v0.3 application candidate.

No stable release has occurred. `0.1.0-dev.3` is a published npm preview. The manifest for `0.1.0-dev.4` is a candidate for the `next` tag and does not imply publication.
