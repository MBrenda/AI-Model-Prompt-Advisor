'use strict';

const form = document.getElementById('config');
const categorySelect = document.getElementById('category');
const taskSelect = document.getElementById('task');
const modelOutput = document.getElementById('model');
const effortOutput = document.getElementById('effort');
const reasonOutput = document.getElementById('reason');
const checksOutput = document.getElementById('checks');
const alternativeOutput = document.getElementById('alternative');
const promptTask = document.getElementById('prompt-task');
const promptDraft = document.getElementById('prompt-draft');
const promptStatus = document.getElementById('prompt-status');
const recommendationStatus = document.getElementById('recommendation-status');
const recommendationManual = document.getElementById('recommendation-manual');
const recommendationText = document.getElementById('recommendation-text');

let recommendation = '';
let recommendationRevision = 0;
let promptRevision = 0;

function populateTasks() {
  const { tasks } = taskCategories[categorySelect.value];
  taskSelect.replaceChildren(...Object.entries(tasks).map(([id, task]) => new Option(task.label, id)));
}

function clearPromptStatus() {
  promptRevision += 1;
  promptStatus.textContent = '';
}

function loadDefaultPrompt() {
  promptTask.textContent = taskSelect.selectedOptions[0].textContent;
  promptDraft.value = promptTemplates[taskSelect.value];
  clearPromptStatus();
}

function renderRecommendation() {
  const selection = new FormData(form);
  const category = selection.get('category');
  const task = selection.get('task');
  const { model, effort, reason, checks, alternative } = getRecommendation(
    category, task, selection.get('difficulty'), selection.get('priority'),
  );

  modelOutput.textContent = model;
  effortOutput.textContent = effort;
  reasonOutput.textContent = reason;
  checksOutput.replaceChildren(...checks.map((check) => {
    const item = document.createElement('li');
    item.textContent = check;
    return item;
  }));
  alternativeOutput.textContent = alternative;

  recommendation = [
    `Category: ${taskCategories[category].label}`,
    `Task: ${taskCategories[category].tasks[task].label}`,
    `Suggested model: ${model}`,
    `Reasoning effort: ${effort}`,
    reason,
    'Checks:',
    ...checks.map((check) => `- ${check}`),
    alternative,
    'Informal guide: verify availability and results.',
  ].join('\n');

  recommendationRevision += 1;
  recommendationStatus.textContent = '';
  recommendationManual.hidden = true;
  recommendationText.value = '';
}

function selectForManualCopy(field) {
  field.focus();
  field.select();
}

async function writeClipboard(text, isCurrent) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Local file URLs and browser policies can restrict the Clipboard API.
  }

  if (!isCurrent()) return false;

  const previousFocus = document.activeElement;
  const source = document.createElement('textarea');
  source.className = 'clipboard-source';
  source.value = text;
  source.readOnly = true;
  source.tabIndex = -1;
  document.body.append(source);
  try {
    source.focus({ preventScroll: true });
    source.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    source.remove();
    previousFocus?.focus();
  }
}

form.addEventListener('change', (event) => {
  if (event.target === categorySelect) populateTasks();
  if (event.target === categorySelect || event.target === taskSelect) loadDefaultPrompt();
  renderRecommendation();
});

form.addEventListener('reset', () => {
  // The reset event fires before the browser restores the form defaults.
  setTimeout(() => {
    populateTasks();
    loadDefaultPrompt();
    renderRecommendation();
  }, 0);
});

document.getElementById('copy-recommendation').addEventListener('click', async () => {
  const revision = ++recommendationRevision;
  const isCurrent = () => revision === recommendationRevision;
  recommendationStatus.textContent = '';
  const copied = await writeClipboard(recommendation, isCurrent);
  if (!isCurrent()) return;

  recommendationManual.hidden = copied;
  if (copied) {
    recommendationStatus.textContent = 'Recommendation copied.';
  } else {
    recommendationText.value = recommendation;
    selectForManualCopy(recommendationText);
    recommendationStatus.textContent = 'Clipboard unavailable. The recommendation is selected for manual copying.';
  }
});

document.getElementById('copy-prompt').addEventListener('click', async () => {
  clearPromptStatus();
  const text = promptDraft.value;
  if (!text.trim()) {
    promptStatus.textContent = 'Enter a prompt before copying.';
    promptDraft.focus();
    return;
  }

  const revision = promptRevision;
  const isCurrent = () => revision === promptRevision;
  const copied = await writeClipboard(text, isCurrent);
  if (!isCurrent()) return;

  if (copied) {
    promptStatus.textContent = 'Prompt copied.';
  } else {
    selectForManualCopy(promptDraft);
    promptStatus.textContent = 'Clipboard unavailable. The prompt is selected for manual copying.';
  }
});

document.getElementById('reset-prompt').addEventListener('click', () => {
  loadDefaultPrompt();
  promptStatus.textContent = 'Default prompt restored.';
});

promptDraft.addEventListener('input', clearPromptStatus);

categorySelect.replaceChildren(...Object.entries(taskCategories).map(
  ([id, category]) => new Option(category.label, id),
));
populateTasks();
loadDefaultPrompt();
renderRecommendation();
