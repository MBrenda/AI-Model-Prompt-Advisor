'use strict';

const models = {
  sol: 'GPT-6.2 Sol',
  astra: 'GPT-6.2 Astra',
  terra: 'GPT-6.1 Terra',
  luna: 'GPT-6 Luna',
};

const architectureGuidance = {
  profile: 'demanding',
  reason: 'Prioritize architectural analysis and decisions with long-term impact.',
  checks: [
    'Define contracts, boundaries and alternatives.',
    'Review security, failure modes and costs before implementation.',
  ],
};

const taskCategories = {
  development: {
    label: 'Software & Use Case Development',
    tasks: {
      implement: {
        label: 'Implement a new use case',
        profile: 'engineering',
        reason: 'A starting point for implementing new logic while following repository conventions.',
        checks: ['Find similar use cases and reuse components.', 'Implement tests and check for regressions.'],
      },
      repo: {
        label: 'Understand an existing repository',
        profile: 'engineering',
        reason: 'Allocate reasoning effort to understanding dependencies, patterns and entry points.',
        checks: ['Read repository instructions and existing contracts.', 'Verify references and dependencies.'],
      },
      design: {
        label: 'Design software architecture',
        ...architectureGuidance,
      },
      api: {
        label: 'Integrate APIs, services or databases',
        profile: 'engineering',
        reason: 'Allocate reasoning effort to contracts, integrations and error handling.',
        checks: ['Verify API documentation and versions.', 'Test timeouts, errors and invalid data.'],
      },
      debug: {
        label: 'Debug and troubleshoot',
        profile: 'demanding',
        reason: 'Match reasoning effort to the difficulty of reproducing and isolating the issue.',
        checks: ['Reproduce the issue before changing code.', 'Validate the root cause with a regression test.'],
      },
      tests: {
        label: 'Create and review tests',
        reason: 'Balance speed and coverage when generating and reviewing tests.',
        checks: ['Include edge cases, errors and valid scenarios.', 'Run the tests and record actual results.'],
      },
      review: {
        label: 'Review code, pull requests or refactor',
        profile: 'demanding',
        reason: 'Prioritize careful review of changes and their impact.',
        checks: ['Review the diff, contracts, security and regressions.', 'Distinguish verified findings from hypotheses.'],
      },
    },
  },
  ai: {
    label: 'AI & Prompt Engineering',
    tasks: {
      agent: {
        label: 'Design AI agents and architecture',
        ...architectureGuidance,
      },
      prompt: {
        label: 'Design prompts and AI workflows',
        profile: 'engineering',
        reason: 'Iterate on instructions and evaluate AI workflow results.',
        checks: ['Define inputs, outputs and acceptance criteria.', 'Evaluate with representative and ambiguous cases.'],
      },
    },
  },
  writing: {
    label: 'Writing & Communication',
    tasks: {
      chat: {
        label: 'Teams or Slack messages',
        model: models.sol,
        effort: 'Low',
        reason: 'Short workplace messages rarely need extensive reasoning.',
        checks: ['Keep it concise and friendly.', 'Check names, dates and intended meaning.'],
      },
      email: {
        label: 'Professional emails',
        model: models.sol,
        effort: 'Medium',
        reason: 'A balanced starting point for clear professional emails.',
        checks: ['Match the audience and desired tone.', 'Verify the request, facts and next steps.'],
      },
      natural: {
        label: 'Natural and conversational writing',
        model: models.terra,
        effort: 'Medium',
        reason: 'An alternative to try when natural, conversational phrasing is the priority.',
        checks: ['Preserve your voice and intended meaning.', 'Remove unnecessary jargon and generic phrasing.'],
      },
      usecasedocs: {
        label: 'Use case documentation',
        model: models.sol,
        effort: 'Medium',
        complexQualityModel: models.astra,
        reason: 'A balanced starting point for use case documentation.',
        checks: ['Describe purpose, inputs, outputs and acceptance criteria.', 'Verify technical details against the implementation.'],
      },
      technicaldocs: {
        label: 'Complex technical documentation',
        model: models.astra,
        effort: 'High',
        reason: 'Complex documentation may benefit from more careful synthesis and technical reasoning.',
        checks: ['Verify architecture, contracts and examples against source material.', 'Identify assumptions and unresolved issues.'],
      },
      proposal: {
        label: 'Professional proposals',
        model: models.astra,
        effort: 'Medium',
        complexQualityModel: models.astra,
        reason: 'A starting point for structured proposals with clear objectives and trade-offs.',
        checks: ['Tailor the proposal to the audience.', 'Check feasibility, evidence and commitments.'],
      },
      translation: {
        label: 'Spanish-English translation',
        model: models.sol,
        effort: 'Low',
        reason: 'Routine Spanish-English translation usually needs limited reasoning.',
        checks: ['Preserve meaning, terminology and tone.', 'Review idioms and ambiguous phrases.'],
      },
      grammar: {
        label: 'Grammar and spelling correction',
        model: models.luna,
        effort: 'Low',
        reason: 'Try a lightweight configuration for focused spelling and grammar corrections.',
        checks: ['Preserve the original meaning and voice.', 'Make only necessary corrections.'],
      },
      tone: {
        label: 'Improve tone and style',
        model: models.terra,
        effort: 'Medium',
        reason: 'An alternative to try for adjusting tone and making writing sound more natural.',
        checks: ['Specify the intended audience and tone.', 'Keep the original intent and personal style.'],
      },
    },
  },
  visual: {
    label: 'Visual & UI Tasks',
    tasks: {
      visual: {
        label: 'Interpret screenshots, UI or charts',
        reason: 'For visual tasks, first confirm that the selected model accepts image inputs.',
        checks: ['Attach relevant screenshots.', 'Verify conclusions against the actual interface.'],
      },
    },
  },
  general: {
    label: 'Everyday & Routine Tasks',
    tasks: {
      daily: {
        label: 'General questions and everyday tasks',
        reason: 'A balanced configuration is usually sufficient for general questions.',
        checks: ['Check accuracy and clarity.', 'Verify important claims against reliable sources.'],
      },
      routine: {
        label: 'Small changes and repetitive tasks',
        reason: 'Reduce reasoning effort when the change is clearly scoped.',
        checks: ['Keep the scope of the change limited.', 'Run a quick check of the result.'],
      },
    },
  },
};

const effortLevels = ['Low', 'Medium', 'High', 'Extra High'];
const priorityNotes = {
  speed: 'The suggestion prioritizes faster iteration.',
  balance: 'The goal is to balance quality and time.',
  quality: 'Careful review and output quality are prioritized.',
};

function recommendWriting(task, difficulty, priority) {
  const maxRank = effortLevels.length - 1;
  let rank = effortLevels.indexOf(task.effort);
  if (difficulty === 'easy') rank = Math.max(0, rank - 1);
  if (difficulty === 'hard') rank = Math.min(maxRank, rank + 1);
  if (priority === 'speed') rank = Math.max(0, rank - 1);
  if (priority === 'quality') rank = Math.min(maxRank, rank + 1);

  let model = task.model;
  if (model === models.luna && (difficulty === 'hard' || rank > 1)) model = models.sol;
  if (difficulty === 'hard' && priority === 'quality' && task.complexQualityModel) {
    model = task.complexQualityModel;
  }
  return { model, effort: effortLevels[rank] };
}

function recommendGeneral(task, difficulty, priority) {
  const demanding = task.profile === 'demanding';
  if (difficulty === 'hard') {
    return {
      model: demanding || priority === 'quality' ? models.astra : models.sol,
      effort: priority === 'speed' ? 'High' : 'Extra High',
    };
  }
  if (difficulty === 'easy') {
    return { model: models.sol, effort: priority === 'quality' ? 'Medium' : 'Instant / Low' };
  }
  const model = demanding && priority !== 'speed' ? models.astra : models.sol;
  const effort = priority !== 'speed' && (task.profile || priority === 'quality') ? 'High' : 'Medium';
  return { model, effort };
}

function getRecommendation(category, taskId, difficulty, priority) {
  const task = taskCategories[category].tasks[taskId];
  const writing = category === 'writing';
  const { model, effort } = writing
    ? recommendWriting(task, difficulty, priority)
    : recommendGeneral(task, difficulty, priority);

  let alternative = `If the result fails your tests, increase reasoning effort or try ${models.astra}.`;
  if (writing) {
    alternative = model === models.sol
      ? `Alternative: try ${models.terra} for tone and style, or Astra for complex technical writing.`
      : `Alternative: ${models.sol} with an appropriate reasoning level, if available.`;
  } else if (model === models.astra) {
    alternative = `Alternative: ${models.sol} with High or Extra High, if available.`;
  }

  return {
    model,
    effort,
    reason: `${task.reason} ${priorityNotes[priority]}`,
    checks: task.checks,
    alternative,
  };
}
