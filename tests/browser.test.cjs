'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { existsSync, mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');

const root = join(__dirname, '..');
const browserPath = process.env.BROWSER_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find(existsSync);

function launchBrowser() {
  assert.ok(browserPath, 'Set BROWSER_PATH to a Chrome, Edge, or Chromium executable.');
  const profile = mkdtempSync(join(tmpdir(), 'prompt-advisor-test-'));
  const browser = spawn(browserPath, [
    '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--remote-debugging-pipe',
    `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true });
  const input = browser.stdio[3];
  const output = browser.stdio[4];
  const pending = new Map();
  const events = new Map();
  const errors = [];
  let nextId = 0;
  let buffer = '';
  let diagnostics = '';
  let disconnect;

  function fail(error) {
    disconnect = error;
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  }

  browser.on('error', fail);
  browser.stderr.setEncoding('utf8');
  browser.stderr.on('data', (chunk) => { diagnostics = (diagnostics + chunk).slice(-6000); });
  browser.on('exit', (code) => fail(new Error(`Browser exited with code ${code}\n${diagnostics}`)));
  input.on('error', fail);
  output.setEncoding('utf8');
  output.on('data', (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\0')) !== -1) {
      const { id, method, params, sessionId, result, error } = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (id) {
        const request = pending.get(id);
        pending.delete(id);
        if (error) request.reject(new Error(error.message));
        else request.resolve(result);
      } else {
        if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails);
        if (method === 'Log.entryAdded' && params.entry.level === 'error') errors.push(params.entry);
        const key = `${sessionId}:${method}`;
        events.get(key)?.();
        events.delete(key);
      }
    }
  });

  function send(method, params = {}, sessionId) {
    if (disconnect) return Promise.reject(disconnect);
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      input.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }

  return {
    errors,
    async open(file) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const command = (method, params) => send(method, params, sessionId);
      await command('Runtime.enable');
      await command('Log.enable');
      await command('Page.enable');

      async function navigate(url) {
        const loaded = new Promise((resolve) => events.set(`${sessionId}:Page.loadEventFired`, resolve));
        const { errorText } = await command('Page.navigate', { url });
        assert.equal(errorText, undefined, url);
        await loaded;
      }

      await navigate(pathToFileURL(join(root, file)).href);
      return {
        command,
        navigate,
        async evaluate(fn, ...args) {
          const { result, exceptionDetails } = await command('Runtime.evaluate', {
            expression: `(${fn})(...${JSON.stringify(args)})`,
            awaitPromise: true,
            returnByValue: true,
          });
          assert.equal(exceptionDetails, undefined, result.description);
          return result.value;
        },
      };
    },
    async close() {
      if (!disconnect && browser.pid) {
        const closed = once(browser, 'close');
        input.end();
        await closed;
      }
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

function recommendationMatrix(legacy) {
  const category = document.getElementById('category');
  const task = document.getElementById('task');
  const records = [];
  for (const option of category.options) {
    category.value = option.value;
    category.dispatchEvent(new Event('change', { bubbles: true }));
    for (const taskOption of task.options) {
      task.value = taskOption.value;
      task.dispatchEvent(new Event('change', { bubbles: true }));
      const id = legacy && option.value === 'ai' && task.value === 'design' ? 'agent' : task.value;
      for (const difficulty of document.querySelectorAll('[name=difficulty]')) {
        difficulty.checked = true;
        for (const priority of document.querySelectorAll('[name=priority]')) {
          priority.checked = true;
          priority.dispatchEvent(new Event('change', { bubbles: true }));
          records.push([
            option.value, option.text, id, taskOption.text, difficulty.value, priority.value,
            document.getElementById('model').textContent, document.getElementById('effort').textContent,
            document.getElementById('alternative').textContent,
          ]);
        }
      }
    }
  }
  return records;
}

test('AI Model & Prompt Advisor in Chromium', { timeout: 45_000 }, async (t) => {
  const browser = launchBrowser();
  t.after(() => browser.close());
  const legacy = await browser.open('gpt_model_selector_en_v4.html');
  const app = await browser.open('index.html');

  await t.test('matches the standalone selector across all 189 task, difficulty, and priority combinations', async () => {
    const baseline = await legacy.evaluate(recommendationMatrix, true);
    assert.equal(baseline.length, 189);
    assert.deepEqual(await app.evaluate(recommendationMatrix, false), baseline);
  });

  await t.test('switches among 21 distinct, task-specific default prompts', async () => {
    const prompts = await app.evaluate(() => {
      const category = document.getElementById('category');
      const task = document.getElementById('task');
      const draft = document.getElementById('prompt-draft');
      const label = document.getElementById('prompt-task');
      const output = [];
      for (const categoryOption of category.options) {
        category.value = categoryOption.value;
        category.dispatchEvent(new Event('change', { bubbles: true }));
        for (const option of task.options) {
          draft.value = 'Replace me';
          task.value = option.value;
          task.dispatchEvent(new Event('change', { bubbles: true }));
          output.push([option.value, option.text, label.textContent, draft.value, promptTemplates[option.value]]);
        }
      }
      return { output, keys: Object.keys(promptTemplates) };
    });
    assert.equal(prompts.output.length, 21);
    assert.equal(new Set(prompts.output.map(([, , , draft]) => draft)).size, 21);
    assert.deepEqual(prompts.output.map(([id]) => id).sort(), prompts.keys.sort());
    for (const [id, label, renderedLabel, draft, template] of prompts.output) {
      assert.equal(renderedLabel, label, id);
      assert.equal(draft, template, id);
      assert.match(draft, /\[[^\]]+\]/, id);
    }
  });

  await t.test('preserves edits on difficulty and priority changes, restores, and resets', async () => {
    const result = await app.evaluate(async () => {
      const form = document.getElementById('config');
      const category = document.getElementById('category');
      const task = document.getElementById('task');
      const draft = document.getElementById('prompt-draft');
      const status = document.getElementById('prompt-status');
      const reset = async () => {
        form.reset();
        await new Promise((resolve) => setTimeout(resolve, 0));
      };

      await reset();
      const original = draft.value;
      draft.value = 'My personalized use case';
      draft.dispatchEvent(new Event('input'));
      form.querySelector('[value=hard]').click();
      form.querySelector('[value=quality]').click();
      const edited = draft.value;
      const effort = document.getElementById('effort').textContent;
      document.getElementById('reset-prompt').click();
      const restored = [draft.value === original, status.textContent];

      draft.value = 'Edit the default task before resetting';
      await reset();
      const sameTaskReset = draft.value === original;
      category.value = 'writing';
      category.dispatchEvent(new Event('change', { bubbles: true }));
      const changed = [task.value, draft.value === promptTemplates.chat];
      draft.value = 'Edit a different category before resetting';
      form.querySelector('[type=reset]').click();
      await new Promise((resolve) => setTimeout(resolve, 0));
      const selection = Object.fromEntries(new FormData(form));
      return { edited, effort, restored, sameTaskReset, changed, selection, resetDraft: draft.value === original, status: status.textContent };
    });
    assert.deepEqual(result, {
      edited: 'My personalized use case',
      effort: 'Extra High',
      restored: [true, 'Default prompt restored.'],
      sameTaskReset: true,
      changed: ['chat', true],
      selection: { category: 'development', task: 'implement', difficulty: 'normal', priority: 'balance' },
      resetDraft: true,
      status: '',
    });
  });

  await t.test('copies the exact edited prompt and recommendation via Clipboard API', async () => {
    const { writes, promptStatus, recommendationStatus } = await app.evaluate(async () => {
      const writes = [];
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (value) => writes.push(value) },
      });
      document.getElementById('prompt-draft').value = ' My edited prompt.\nKeep this formatting. ';
      document.getElementById('copy-prompt').click();
      document.getElementById('copy-recommendation').click();
      await new Promise((resolve) => setTimeout(resolve, 0));
      return {
        writes,
        promptStatus: document.getElementById('prompt-status').textContent,
        recommendationStatus: document.getElementById('recommendation-status').textContent,
      };
    });
    assert.equal(writes.length, 2);
    assert.equal(writes[0], ' My edited prompt.\nKeep this formatting. ');
    assert.match(writes[1], /Task: Implement a new use case\nSuggested model: GPT-6\.2 Sol\nReasoning effort: High/);
    assert.match(writes[1], /Checks:\n- Find similar use cases and reuse components\./);
    assert.equal(promptStatus, 'Prompt copied.');
    assert.equal(recommendationStatus, 'Recommendation copied.');
  });

  await t.test('handles rejected and unavailable clipboard APIs, blank drafts, and manual copying', async () => {
    const result = await app.evaluate(async () => {
      const wait = () => new Promise((resolve) => setTimeout(resolve, 0));
      const draft = document.getElementById('prompt-draft');
      const copyPrompt = document.getElementById('copy-prompt');
      const copyRecommendation = document.getElementById('copy-recommendation');
      const promptStatus = document.getElementById('prompt-status');
      const recommendationStatus = document.getElementById('recommendation-status');
      let nativeCalls = 0;
      let legacyCalls = 0;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async () => {
          nativeCalls += 1;
          throw new DOMException('Denied', 'NotAllowedError');
        } },
      });
      document.execCommand = (command) => {
        legacyCalls += 1;
        return command === 'copy' && document.activeElement.value === 'Fallback text';
      };
      draft.value = 'Fallback text';
      copyPrompt.focus();
      copyPrompt.click();
      await wait();
      const fallback = [promptStatus.textContent, document.activeElement.id, nativeCalls, legacyCalls];

      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
      document.execCommand = () => { throw new Error('Legacy copy blocked'); };
      copyPrompt.click();
      await wait();
      const manualPrompt = [promptStatus.textContent, document.activeElement.id, draft.selectionStart, draft.selectionEnd];

      document.execCommand = () => false;
      copyRecommendation.click();
      await wait();
      const manual = document.getElementById('recommendation-text');
      const manualRecommendation = [
        !document.getElementById('recommendation-manual').hidden, recommendationStatus.textContent,
        document.activeElement.id, manual.selectionStart, manual.selectionEnd === manual.value.length,
      ];

      draft.value = '  ';
      copyPrompt.click();
      const blank = [promptStatus.textContent, document.activeElement.id];
      document.querySelector('[value=speed]').click();
      const manualClosed = document.getElementById('recommendation-manual').hidden;
      return { fallback, manualPrompt, manualRecommendation, blank, manualClosed };
    });
    assert.deepEqual(result, {
      fallback: ['Prompt copied.', 'copy-prompt', 1, 1],
      manualPrompt: ['Clipboard unavailable. The prompt is selected for manual copying.', 'prompt-draft', 0, 13],
      manualRecommendation: [
        true, 'Clipboard unavailable. The recommendation is selected for manual copying.',
        'recommendation-text', 0, true,
      ],
      blank: ['Enter a prompt before copying.', 'prompt-draft'],
      manualClosed: true,
    });
  });

  await t.test('ignores a pending copy result after the draft changes', async () => {
    const status = await app.evaluate(async () => {
      let rejectCopy;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => new Promise((_, reject) => { rejectCopy = reject; }) },
      });
      document.execCommand = () => { throw new Error('Unexpected fallback'); };
      const draft = document.getElementById('prompt-draft');
      draft.value = 'Draft when copying started';
      document.getElementById('copy-prompt').click();
      draft.value = 'New edit';
      draft.dispatchEvent(new Event('input'));
      rejectCopy(new DOMException('Denied', 'NotAllowedError'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      return document.getElementById('prompt-status').textContent;
    });
    assert.equal(status, '');
  });

  await t.test('exposes accessible control names and supports keyboard navigation with visible focus', async () => {
    await app.navigate(pathToFileURL(join(root, 'index.html')).href);
    const { nodes } = await app.command('Accessibility.getFullAXTree');
    const hasNode = (role, name) => nodes.some((node) =>
      !node.ignored && node.role?.value === role && node.name?.value.includes(name));
    for (const [role, name] of [
      ['combobox', 'Category'], ['combobox', 'Task type'], ['group', 'Difficulty'], ['group', 'Priority'],
      ['textbox', 'Suggested prompt'], ['button', 'Copy prompt'], ['button', 'Copy recommendation'],
      ['button', 'Restore default prompt'], ['button', 'Reset form'], ['heading', 'Quick Reference'],
      ['heading', 'About This Tool'], ['link', 'OpenAI Help Center'], ['status', ''],
    ]) {
      assert.ok(hasNode(role, name), `${role}: ${name}`);
    }

    await app.command('Page.bringToFront');
    for (const target of [
      'category', 'task', 'normal', 'balance', 'Reset form',
      'copy-recommendation', 'prompt-draft', 'copy-prompt', 'reset-prompt', 'OpenAI Help Center',
    ]) {
      await app.command('Input.dispatchKeyEvent', {
        type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9,
      });
      await app.command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab' });
      const focused = await app.evaluate(() => {
        const active = document.activeElement;
        return [
          active.id || active.value || active.textContent.trim(),
          active.matches(':focus-visible') && parseFloat(getComputedStyle(active).outlineWidth) >= 3,
        ];
      });
      assert.deepEqual(focused, [target, true]);
    }
  });

  await t.test('keeps content within mobile, tablet, and desktop viewports in light and dark modes', async () => {
    for (const theme of ['light', 'dark']) {
      await app.command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
      for (const width of [320, 390, 768, 1024, 1440]) {
        await app.command('Emulation.setDeviceMetricsOverride', {
          width, height: 900, deviceScaleFactor: 1, mobile: width < 500,
        });
        const layout = await app.evaluate(() => ({
          viewport: window.innerWidth,
          availableWidth: document.documentElement.clientWidth,
          contentWidth: document.documentElement.scrollWidth,
          columns: getComputedStyle(document.querySelector('.layout')).gridTemplateColumns.split(' ').length,
          theme: getComputedStyle(document.documentElement).colorScheme,
        }));
        assert.equal(layout.viewport, width);
        assert.ok(layout.contentWidth <= layout.availableWidth, `${width}px ${theme} overflow`);
        assert.equal(layout.columns, width >= 832 ? 2 : 1);
        assert.equal(layout.theme, theme);
      }
    }
  });

  await t.test('has readable theme colors and visible control boundaries', async () => {
    const pairs = [
      ['--text', '--surface', 4.5], ['--text', '--background', 4.5],
      ['--muted', '--surface', 4.5], ['--muted', '--background', 4.5],
      ['--accent', '--accent-soft', 4.5], ['--accent', '--background', 4.5],
      ['--accent', '--surface', 4.5], ['--on-button', '--button', 4.5],
      ['--on-button', '--button-hover', 4.5], ['--control', '--surface', 3],
    ];
    for (const theme of ['light', 'dark']) {
      await app.command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
      const ratios = await app.evaluate((pairs) => {
        const style = getComputedStyle(document.documentElement);
        function luminance(property) {
          const hex = style.getPropertyValue(property).trim().slice(1);
          const rgb = hex.length === 3 ? [...hex].map((digit) => digit.repeat(2)) : hex.match(/../g);
          return rgb.map((channel) => parseInt(channel, 16) / 255)
            .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
            .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
        }
        return pairs.map(([foreground, background]) => {
          const values = [luminance(foreground), luminance(background)];
          return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
        });
      }, pairs);
      for (const [index, [foreground, background, minimum]] of pairs.entries()) {
        assert.ok(ratios[index] >= minimum, `${theme} ${foreground} on ${background}: ${ratios[index].toFixed(2)}`);
      }
    }
  });

  await t.test('reports no uncaught JavaScript or browser resource errors', () => {
    assert.deepEqual(browser.errors, []);
  });
});
