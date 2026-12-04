const copyButton = document.querySelector('[data-copy]');

copyButton?.addEventListener('click', async () => {
  const command = copyButton.dataset.copy;
  if (!command) return;
  try {
    await navigator.clipboard.writeText(command);
    copyButton.textContent = 'Copied';
  } catch {
    const helper = document.createElement('textarea');
    helper.value = command;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.append(helper);
    helper.select();
    copyButton.textContent = document.execCommand('copy') ? 'Copied' : 'Select & copy';
    helper.remove();
  }
  window.setTimeout(() => { copyButton.textContent = 'Copy'; }, 1800);
});

const scenarios = {
  missing: {
    change: 'The agent adds login code and a test.',
    test: 'Test: login succeeds (passed)',
    binding: 'REQ-1: no explicit test binding',
    reason: 'A passing test is not proof until it is bound to the requirement.',
    verified: false,
  },
  verified: {
    change: 'The exact login test is bound to REQ-1.',
    test: 'Fresh test: login succeeds (passed)',
    binding: 'REQ-1: bound to the login test',
    reason: 'The exact test passes against the current repository state.',
    verified: true,
  },
  regression: {
    change: 'A later change breaks login with valid credentials.',
    test: 'Fresh test: login succeeds (failed)',
    binding: 'REQ-1: still bound to the login test',
    reason: 'The previous passing result does not count for the changed code.',
    verified: false,
  },
};

const scenarioSelect = document.querySelector('[data-scenario]');
const replayButton = document.querySelector('[data-replay]');
const terminalStatus = document.querySelector('[data-terminal-status]');
const proof = document.querySelector('#demo-proof');

if (scenarioSelect && replayButton && terminalStatus && proof) {
  const steps = [...proof.querySelectorAll('.proof-step')];
  const change = proof.querySelector('[data-demo-change]');
  const test = proof.querySelector('[data-demo-test]');
  const binding = proof.querySelector('[data-demo-binding]');
  const reason = proof.querySelector('[data-demo-reason]');
  const verdict = proof.querySelector('[data-demo-verdict]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const idleStatus = terminalStatus.textContent;
  let replayTimers = [];

  function stopReplay() {
    replayTimers.forEach((timer) => window.clearTimeout(timer));
    replayTimers = [];
    steps.forEach((step) => step.classList.add('is-visible'));
    terminalStatus.textContent = idleStatus;
  }

  function showScenario() {
    stopReplay();
    const scenario = scenarios[scenarioSelect.value] ?? scenarios.missing;
    change.textContent = scenario.change;
    test.textContent = scenario.test;
    binding.textContent = scenario.binding;
    reason.textContent = scenario.reason;
    verdict.textContent = scenario.verified ? 'VERIFIED' : 'NOT_VERIFIED';
    verdict.classList.toggle('not-verified', !scenario.verified);
  }

  function replayProof() {
    stopReplay();
    if (reducedMotion.matches) return;
    steps.forEach((step) => step.classList.remove('is-visible'));
    terminalStatus.textContent = 'Replaying example…';
    replayTimers = steps.map((step, index) => window.setTimeout(() => {
      step.classList.add('is-visible');
      if (index === steps.length - 1) stopReplay();
    }, 280 * (index + 1)));
  }

  scenarioSelect.addEventListener('change', showScenario);
  replayButton.addEventListener('click', replayProof);
  function updateMotion() {
    stopReplay();
    replayButton.hidden = reducedMotion.matches;
  }
  reducedMotion.addEventListener('change', updateMotion);
  showScenario();
  updateMotion();
  document.querySelector('[data-demo-controls]').hidden = false;
}
