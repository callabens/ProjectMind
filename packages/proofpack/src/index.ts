import { join } from "node:path";
import { readdir, readFile } from "node:fs/promises";
import { PROJECTMIND_VERSION, nowIso, projectMindDir, readJson, stableId, writeJson, type ChangeSummary, type EvidenceRecord, type IntentContract, type ProofPack, type VerificationResult } from "../../core/src/index.ts";
import { proofPackSchema } from "../../core/src/schema.ts";
import { repositoryState } from "../../git/src/index.ts";

export type ProofPackRequirementState = "VERIFIED" | "UNVERIFIED" | "FAILED" | "ABSENT";

export interface ProofPackRequirementDiff {
  requirementId: string;
  statementBefore?: string;
  statementAfter?: string;
  before: ProofPackRequirementState;
  after: ProofPackRequirementState;
  change: "ADDED" | "REMOVED" | "CHANGED" | "UNCHANGED";
}

export interface ProofPackDiff {
  version: 1;
  project: string;
  before: { proofId: string; commit?: string; status: VerificationResult["status"] };
  after: { proofId: string; commit?: string; status: VerificationResult["status"] };
  verdictChanged: boolean;
  requirements: ProofPackRequirementDiff[];
  summary: { added: number; removed: number; changed: number; unchanged: number };
}

export interface ProofPackHistoryEntry {
  proofId: string;
  createdAt: string;
  project: string;
  intentId: string;
  intentTitle: string;
  status: VerificationResult["status"];
  commit?: string;
  path: string;
}

export type HistoricalProofStatus =
  | { status: "NOT_AVAILABLE"; reason: string }
  | { status: "INVALID_ARTIFACT"; reason: string }
  | { status: "MATCHING_REPOSITORY_STATE" | "STALE"; proofId: string; createdAt: string; intentId: string; recordedVerdict: VerificationResult["status"]; recordedRepositoryState: string; currentRepositoryState: string };

export type HistoricalVerificationFeedback =
  | { status: "NOT_AVAILABLE"; reason: string; nextAction: string }
  | { status: "INVALID_ARTIFACT"; reason: string; nextAction: string }
  | {
    status: "MATCHING_REPOSITORY_STATE" | "STALE";
    proofId: string;
    intentId: string;
    recordedVerdict: VerificationResult["status"];
    reasons: string[];
    requirements: Array<{ requirementId: string; statement: string; status: "VERIFIED" | "UNVERIFIED" | "FAILED"; evidenceIds: string[] }>;
    requiredCommands: VerificationResult["requiredCommandResults"];
    nextAction: string;
  };

export function validateProofPack(value: unknown): ProofPack {
  return proofPackSchema.parse(value) as ProofPack;
}

export async function getHistoricalProofStatus(root: string): Promise<HistoricalProofStatus> {
  let value: unknown;
  try {
    value = await readJson(join(projectMindDir(root), "latest-proof.json"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { status: "NOT_AVAILABLE", reason: "No historical ProofPack has been generated in this environment." };
    throw error;
  }
  let proof: ProofPack;
  try {
    proof = validateProofPack(value);
  } catch (error) {
    return { status: "INVALID_ARTIFACT", reason: `The stored historical ProofPack is invalid: ${error instanceof Error ? error.message : String(error)}` };
  }
  const recordedRepositoryState = proof.verification.repositoryState;
  if (!recordedRepositoryState) return { status: "INVALID_ARTIFACT", reason: "The stored historical ProofPack has no verification repository state." };
  const currentRepositoryState = await repositoryState(root);
  return {
    status: recordedRepositoryState === currentRepositoryState ? "MATCHING_REPOSITORY_STATE" : "STALE",
    proofId: proof.id,
    createdAt: proof.createdAt,
    intentId: proof.intent.id,
    recordedVerdict: proof.verification.status,
    recordedRepositoryState,
    currentRepositoryState,
  };
}

export async function getHistoricalVerificationFeedback(root: string): Promise<HistoricalVerificationFeedback> {
  const freshness = await getHistoricalProofStatus(root);
  if (freshness.status === "NOT_AVAILABLE") return { ...freshness, nextAction: "Run a reviewed verification workflow to generate the first ProofPack." };
  if (freshness.status === "INVALID_ARTIFACT") return { ...freshness, nextAction: "Discard or repair the invalid artifact, then run fresh verification." };
  const proof = validateProofPack(await readJson(join(projectMindDir(root), "latest-proof.json")));
  const statements = new Map(proof.intent.requirements.map((item) => [item.id, item.statement]));
  const requirements = proof.verification.requirements.map((item) => ({
    requirementId: item.requirementId,
    statement: statements.get(item.requirementId) ?? item.requirementId,
    status: item.status,
    evidenceIds: item.evidenceIds,
  }));
  const nextAction = freshness.status === "STALE"
    ? "Repository state changed after this ProofPack; run fresh verification before acting on its recorded verdict."
    : proof.verification.status === "VERIFIED"
      ? "No remediation is recorded for this repository state."
      : "Address the reported requirement or command failures, then request fresh verification.";
  return {
    status: freshness.status,
    proofId: proof.id,
    intentId: proof.intent.id,
    recordedVerdict: proof.verification.status,
    reasons: proof.verification.reasons,
    requirements,
    requiredCommands: proof.verification.requiredCommandResults,
    nextAction,
  };
}

export function diffProofPacks(beforeValue: unknown, afterValue: unknown): ProofPackDiff {
  const before = validateProofPack(beforeValue);
  const after = validateProofPack(afterValue);
  if (before.project !== after.project) {
    throw new Error(`Cannot compare ProofPacks from different projects: ${before.project} and ${after.project}`);
  }
  const beforeResults = new Map(before.verification.requirements.map((item) => [item.requirementId, item.status]));
  const afterResults = new Map(after.verification.requirements.map((item) => [item.requirementId, item.status]));
  const beforeStatements = new Map(before.intent.requirements.map((item) => [item.id, item.statement]));
  const afterStatements = new Map(after.intent.requirements.map((item) => [item.id, item.statement]));
  const ids = [...new Set([...beforeResults.keys(), ...afterResults.keys()])].sort((left, right) => left.localeCompare(right, "en"));
  const requirements = ids.map((requirementId): ProofPackRequirementDiff => {
    const beforeState = beforeResults.get(requirementId) ?? "ABSENT";
    const afterState = afterResults.get(requirementId) ?? "ABSENT";
    const statementBefore = beforeStatements.get(requirementId);
    const statementAfter = afterStatements.get(requirementId);
    const change = beforeState === "ABSENT" ? "ADDED"
      : afterState === "ABSENT" ? "REMOVED"
        : beforeState !== afterState || statementBefore !== statementAfter ? "CHANGED"
          : "UNCHANGED";
    return { requirementId, ...(statementBefore ? { statementBefore } : {}), ...(statementAfter ? { statementAfter } : {}), before: beforeState, after: afterState, change };
  });
  return {
    version: 1,
    project: before.project,
    before: { proofId: before.id, ...(before.commit ? { commit: before.commit } : {}), status: before.verification.status },
    after: { proofId: after.id, ...(after.commit ? { commit: after.commit } : {}), status: after.verification.status },
    verdictChanged: before.verification.status !== after.verification.status,
    requirements,
    summary: {
      added: requirements.filter((item) => item.change === "ADDED").length,
      removed: requirements.filter((item) => item.change === "REMOVED").length,
      changed: requirements.filter((item) => item.change === "CHANGED").length,
      unchanged: requirements.filter((item) => item.change === "UNCHANGED").length,
    },
  };
}

export async function listProofPackHistory(
  root: string,
  options: { intentId?: string; limit?: number } = {},
): Promise<ProofPackHistoryEntry[]> {
  const directory = join(projectMindDir(root), "proofs");
  let names: string[];
  try {
    names = await readdir(directory);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const entries = await Promise.all(names.filter((name) => name.endsWith(".json")).map(async (name) => {
    const path = join(directory, name);
    const proof = validateProofPack(JSON.parse(await readFile(path, "utf8")));
    return {
      proofId: proof.id,
      createdAt: proof.createdAt,
      project: proof.project,
      intentId: proof.intent.id,
      intentTitle: proof.intent.title,
      status: proof.verification.status,
      ...(proof.commit ? { commit: proof.commit } : {}),
      path,
    } satisfies ProofPackHistoryEntry;
  }));
  const filtered = options.intentId ? entries.filter((entry) => entry.intentId === options.intentId) : entries;
  filtered.sort((left, right) => right.createdAt.localeCompare(left.createdAt) || left.proofId.localeCompare(right.proofId, "en"));
  return options.limit === undefined ? filtered : filtered.slice(0, options.limit);
}

function selectHistoricalProof(history: ProofPackHistoryEntry[], proofId: string): ProofPackHistoryEntry {
  const matches = history.filter((entry) => entry.proofId === proofId);
  if (matches.length === 0) throw new Error(`Historical ProofPack not found: ${proofId}`);
  if (matches.length > 1) throw new Error(`Historical ProofPack id is ambiguous: ${proofId}`);
  return matches[0]!;
}

export async function summarizeHistoricalProof(root: string, proofId: string) {
  if (!/^proof_[a-f0-9]{24}$/.test(proofId)) throw new Error("Expected a ProofPack id from 'projectmind proof history'.");
  const entry = selectHistoricalProof(await listProofPackHistory(root), proofId);
  const pack = validateProofPack(JSON.parse(await readFile(entry.path, "utf8")));
  if (pack.id !== proofId) throw new Error("Historical ProofPack changed while being read.");
  return {
    version: 1 as const,
    historical: true as const,
    proofId: pack.id,
    project: pack.project,
    intentId: pack.intent.id,
    createdAt: pack.createdAt,
    commit: pack.commit ?? null,
    recordedVerdict: pack.verification.status,
    requirements: pack.verification.requirements.map(({ requirementId, status, evidenceIds }) => ({
      requirementId, status, evidenceCount: evidenceIds.length,
    })),
  };
}

export async function diffProofPackHistory(root: string, beforeProofId: string, afterProofId: string): Promise<ProofPackDiff> {
  const history = await listProofPackHistory(root);
  const before = selectHistoricalProof(history, beforeProofId);
  const after = selectHistoricalProof(history, afterProofId);
  return diffProofPacks(
    JSON.parse(await readFile(before.path, "utf8")),
    JSON.parse(await readFile(after.path, "utf8")),
  );
}

export async function createProofPack(
  root: string,
  projectName: string,
  intent: IntentContract,
  change: ChangeSummary,
  evidence: EvidenceRecord[],
  verification: VerificationResult,
): Promise<ProofPack> {
  const createdAt = nowIso();
  const proof: ProofPack = {
    version: 1,
    projectMindVersion: PROJECTMIND_VERSION,
    scope: "declared-command-checks",
    id: stableId("proof", `${intent.id}:${change.commit ?? "working-tree"}:${createdAt}`),
    createdAt,
    project: projectName,
    ...(change.commit ? { commit: change.commit } : {}),
    intent,
    change,
    evidence,
    verification,
  };
  validateProofPack(proof);
  const suffix = (change.commit ?? "working-tree").slice(0, 10);
  await writeJson(join(projectMindDir(root), "proofs", `${intent.id}-${suffix}-${proof.id}.json`), proof);
  await writeJson(join(projectMindDir(root), "latest-proof.json"), proof);
  return proof;
}
