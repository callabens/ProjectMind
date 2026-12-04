const examples = {
  missing: {
    test: ['PASS', 'pass', 'sign-in succeeds'],
    binding: ['MISSING', 'warn', 'No testcase bound'],
    verdict: ['NOT_VERIFIED', 'warn', '!', 'The test passes, but it hasn’t been tied to this requirement.'],
    requirement: 'UNVERIFIED',
    proof: 'proof_111111111111111111111111',
  },
  verified: {
    test: ['PASS', 'pass', 'sign-in succeeds'],
    binding: ['BOUND', 'pass', 'REQ-1 → sign-in succeeds'],
    verdict: ['VERIFIED', 'pass', '✓', 'The bound test passes against this repository state.'],
    requirement: 'VERIFIED',
    proof: 'proof_222222222222222222222222',
  },
  regression: {
    test: ['FAIL', 'fail', 'sign-in succeeds'],
    binding: ['BOUND', 'pass', 'REQ-1 → sign-in succeeds'],
    verdict: ['NOT_VERIFIED', 'fail', '×', 'A new change broke sign-in. The previous pass can’t be reused.'],
    requirement: 'FAILED',
    proof: 'proof_333333333333333333333333',
  },
};

const find = (name) => document.querySelector('[data-' + name + ']');
const scenarios = [...document.querySelectorAll('[data-scenario]')];

function setRow(name, [label, tone, detail]) {
  const badge = find(name + '-badge');
  badge.textContent = label;
  badge.className = 'tag ' + tone;
  find(name + '-detail').textContent = detail;
}

function showExample(key) {
  const example = examples[key];
  if (!example) return;
  const [status, tone, symbol, reason] = example.verdict;
  scenarios.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.scenario === key)));
  setRow('test', example.test);
  setRow('bind', example.binding);
  find('verdict-card').dataset.tone = tone;
  find('verdict-icon').textContent = symbol;
  find('demo-verdict').textContent = status;
  find('demo-reason').textContent = reason;
  find('proof-json').textContent = JSON.stringify({
    version: 1,
    intentId: 'PM-0001',
    proofId: example.proof,
    status,
    requirements: [{ requirementId: 'REQ-1', status: example.requirement }],
  }, null, 2);
}

scenarios.forEach((button) => button.addEventListener('click', () => showExample(button.dataset.scenario)));

const copyTimers = new WeakMap();
const copyStatus = find('copy-status');

async function copyText(value) {
  try {
    if (!navigator.clipboard) throw new Error('Clipboard not available');
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = value;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    field.setAttribute('readonly', '');
    document.body.append(field);
    const previousFocus = document.activeElement;
    field.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    }
  }
}

document.querySelectorAll('[data-copy-target]').forEach((button) => {
  const originalLabel = button.textContent;
  button.addEventListener('click', async () => {
    const source = document.querySelector(button.dataset.copyTarget);
    if (!source) return;
    const ok = await copyText(source.textContent.trim());
    window.clearTimeout(copyTimers.get(button));
    button.textContent = ok ? 'Copied' : 'Select and copy';
    copyStatus.textContent = ok ? 'Copied to clipboard.' : 'Copy failed. Select and copy the text manually.';
    copyTimers.set(button, window.setTimeout(() => {
      button.textContent = originalLabel;
      copyStatus.textContent = '';
    }, 2000));
  });
});

document.querySelectorAll('[data-enhance]').forEach((element) => { element.hidden = false; });
