import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, delimiter } from 'node:path';
const archive = resolve(process.argv[2] ?? '../projectmind-preview.tgz');
const root = mkdtempSync(join(tmpdir(), 'pm-package-'));
try {
  const manifest = JSON.parse(execFileSync('tar', ['-xOzf', archive, 'package/package.json'], { encoding: 'utf8' }));
  const packageName = manifest.name;
  if (typeof packageName !== 'string' || packageName.length === 0) throw new Error('Packed package has no name');
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'package-smoke', private: true }));
  execFileSync('npm', ['install', '--omit=dev', '--ignore-scripts', '--no-package-lock', '--no-audit', '--no-fund', '--no-save', archive], { cwd: root, stdio: 'inherit' });
  const pkgRoot = join(root, 'node_modules', packageName);
  const bin = join(pkgRoot, manifest.bin.projectmind);
  const version = execFileSync('npm', ['exec', '--offline', '--', 'projectmind', '--version'], { cwd: root, encoding: 'utf8' }).trim();
  if (version !== manifest.version) throw new Error('Installed projectmind binary reported the wrong version');
  const help = execFileSync(process.execPath, [bin, '--help'], { cwd: pkgRoot, encoding: 'utf8' });
  if (!help.includes('intent bind') || !help.includes('demo [--pace <ms>] [--keep]')) throw new Error('Packaged CLI is incomplete');
  execFileSync(process.execPath, ['--input-type=module', '--eval', `
    import { PROVIDER_API_VERSION, resolveProviderCommands } from ${JSON.stringify(packageName + '/provider-sdk')};
    import { gitDiffCheckProvider } from ${JSON.stringify(packageName + '/provider-examples/git-diff-check')};
    import { eslintCheckProvider } from ${JSON.stringify(packageName + '/provider-examples/eslint-check')};
    if (PROVIDER_API_VERSION !== 'projectmind.provider/v1') throw new Error('Wrong provider API version');
    const commands = await resolveProviderCommands(gitDiffCheckProvider, { root: process.cwd(), project: { name: 'smoke', root: '.' } });
    if (commands[0]?.command !== 'git diff --check') throw new Error('Packaged provider example failed');
    const eslintCommands = await resolveProviderCommands(eslintCheckProvider, { root: process.cwd(), project: { name: 'smoke', root: '.' } });
    if (eslintCommands[0]?.command !== 'npx --no-install eslint .') throw new Error('Packaged ESLint provider example failed');
  `], { cwd: pkgRoot, stdio: 'inherit' });
  const target = join(root, 'consumer');
  mkdirSync(target);
  writeFileSync(join(target, 'package.json'), JSON.stringify({ name: 'consumer', type: 'module', scripts: { test: 'node --test auth.test.js' } }));
  writeFileSync(join(target, 'auth.js'), 'export const login = (user) => Boolean(user && user.id);\n');
  writeFileSync(join(target, 'auth.test.js'), 'import test from "node:test"; import assert from "node:assert/strict"; import { login } from "./auth.js"; test("login", () => assert.equal(login({ id: "u1" }), true));\n');
  execFileSync('git', ['init', '-q'], { cwd: target });
  execFileSync('git', ['add', '.'], { cwd: target });
  execFileSync('git', ['-c', 'user.name=Package Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'consumer'], { cwd: target });
  const env = { ...process.env, PATH: [join(root, 'node_modules', '.bin'), process.env.PATH ?? ''].join(delimiter) };
  const run = (...args) => execFileSync(process.execPath, [bin, ...args], { cwd: target, env, encoding: 'utf8' });
  const demo = run('demo');
  if (!demo.includes('Observed: NOT_VERIFIED -> VERIFIED -> NOT_VERIFIED')) throw new Error('Packaged demo failed');
  run('init');
  run('intent', 'create', 'Login contract', '--require', 'Login succeeds');
  run('intent', 'bind', 'REQ-1', '--command', 'node --test --test-reporter=junit auth.test.js', '--test', 'login');
  const verified = run('verify');
  if (!verified.includes('\nVERIFIED\n')) throw new Error('Packaged verification failed');
  run('integration', 'init', 'claude-code');
  const check = JSON.parse(run('integration', 'check', 'all', '--json'));
  const expectedClients = { 'claude-code': 'READY', codex: 'NOT_CONFIGURED', cursor: 'NOT_CONFIGURED', vscode: 'NOT_CONFIGURED' };
  const integrationStates = Object.fromEntries(check.integrations.map(({ client, status }) => [client, status]));
  if (check.status !== 'READY' || check.integrations.length !== 4 || Object.entries(expectedClients).some(([client, status]) => integrationStates[client] !== status)) {
    throw new Error('Installed CLI did not report integration states correctly');
  }

  const fresh = JSON.parse(run('verify', '--json'));
  if (fresh.status !== 'VERIFIED' || fresh.requirements[0]?.status !== 'VERIFIED' || !fresh.proofId) {
    throw new Error('Installed CLI did not report fresh verification as JSON');
  }
  const historical = JSON.parse(run('proof', 'show', fresh.proofId, '--json'));
  if (historical.historical !== true || historical.proofId !== fresh.proofId || historical.recordedVerdict !== fresh.status || historical.requirements[0]?.evidenceCount !== 1) {
    throw new Error('Installed CLI did not read the ProofPack produced by verify');
  }
  console.log('Installed CLI: version, integration check all, verify JSON, and proof show passed.');
  console.log('Packaged CLI and provider SDK work with production dependencies only.');
} finally {
  rmSync(root, { recursive: true, force: true });
}
