import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

test('landing page explains fresh evidence and labels the browser demo as a simulation', () => {
  assert.match(html, /Your agent says/);
  assert.match(html, /ProjectMind checks AI-written code against explicit requirements, fresh test results, and the exact repository state/);
  assert.match(html, /SIMULATION/);
  assert.match(html, /NO CODE RUNS/);
  assert.match(html, /NO testcase bound/i);
  assert.match(html, /NOT_VERIFIED/);
  assert.match(html, /Inspect example CLI JSON/);
});

test('landing page links to install, source, npm, and online MCP docs', () => {
  assert.match(html, /npm install -g @callabens\/projectmind@next/);
  assert.match(html, /https:\/\/github\.com\/callabens\/ProjectMind/);
  assert.match(html, /https:\/\/www\.npmjs\.com\/package\/@callabens\/projectmind/);
  assert.match(html, /docs\/ONLINE_MCP\.md/);
});

test('landing page preserves the demo and install anchors and the health and MCP endpoints', () => {
  assert.match(html, /id="demo"/);
  assert.match(html, /id="install"/);
  assert.match(html, /href="\/health"/);
  assert.match(html, /href="\/mcp"/);
});

test('landing page labels the minimum preview version for CI JSON output', () => {
  assert.match(html, /JSON output requires ProjectMind <code>0\.1\.0-dev\.4<\/code> or newer/);
  assert.match(html, /older previews support plain <code>projectmind verify<\/code>/);
});
