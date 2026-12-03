'use strict';

// Each key matches a task ID in models.js.
const promptTemplates = {
  implement: `Implement [use case] in [repository]. The change is complete when [acceptance criteria]. Respect [constraints].

Read the project instructions and find the nearest existing implementation before editing. Outline a brief plan, reuse established components, and preserve behavior outside the requested scope. Cover valid inputs, edge cases, and expected failures.

Run the relevant checks when available. Summarize the changed files, the results you observed, and any assumptions or remaining gaps.`,

  repo: `Explain how [feature or workflow] works in [repository] to someone new to the project. Focus on [question or area].

Start at the actual entry point and trace the main flow through the relevant components and dependencies. Refer to file paths and symbols so I can follow along. Explain the conventions that affect this area and flag any steps you could only infer.

Keep the exploration read-only. Finish with the files I should read first and why.`,

  design: `Propose a software architecture for [system or feature] given [requirements, scale, and constraints].

Define component responsibilities, interface contracts, data flow, and operational failure modes. Compare feasible options using the relevant security, reliability, cost, and maintenance trade-offs. Recommend one approach and explain which assumptions could change the decision.

Outline implementation milestones and the tests that would validate the design.`,

  api: `Integrate [API, service, or database] into [application] for [workflow]. Use [contract, schema, or documentation] and follow the project's integration conventions.

Confirm the supported version and data contract. Specify authentication, validation, timeouts, retry behavior, and error mapping where relevant. Keep credentials out of examples, logs, and source files.

Test a successful request and representative failures, including malformed data and unavailable dependencies. Report which checks ran and flag any contract details that still need confirmation.`,

  debug: `Investigate [symptom] in [environment]. The expected behavior is [expected behavior]. Use [steps to reproduce, logs, or affected code].

Reproduce the problem when possible and trace it from the observed failure to the smallest relevant part of the code. Explain the evidence for the likely cause and distinguish unresolved hypotheses.

Propose a minimal fix and a regression check. Report the steps actually performed, their results, and what remains unverified.`,

  tests: `Create or review tests for [behavior] using [code or specification] and the project's existing test framework.

Identify the expected observable outcomes before writing assertions. Cover the normal path, meaningful boundaries, error cases, and known regressions. Use deterministic data and isolate dependencies where that improves test reliability.

Run the relevant suite if the environment supports it. Report the actual results and name important scenarios the tests still miss.`,

  review: `Review [diff, pull request, or proposed refactor] against [requirements or existing behavior].

Look for correctness, compatibility, security, and regression risks. Check affected interfaces and callers. For each actionable finding, give its severity, file and line if available, the scenario that triggers it, its impact, and a focused fix.

Separate verified findings from questions and clearly state which checks you performed.`,

  agent: `Design an AI agent for [use case] within [operating constraints and available tools].

Define the user goal, required inputs and outputs, tool permissions, and stopping conditions. Explain how the agent will ground its responses, handle failed tool calls and missing context, and request approval before consequential actions.

Propose an evaluation set that includes routine tasks and failure cases. Give measurable acceptance criteria and identify decisions that depend on unresolved requirements.`,

  prompt: `Improve [draft prompt or AI workflow] for [objective]. The intended users are [audience], and a successful result meets [acceptance criteria].

Specify the inputs, task, constraints, and output format in plain language. Address missing and ambiguous inputs, and add an example where it clarifies the desired response.

Return the revised prompt, a brief explanation of the most important changes, and evaluation cases with expected outcomes. Identify any results that still need to be tested.`,

  chat: `Rewrite [message] for [Teams or Slack audience]. My goal is [request, update, or decision].

Keep it concise and friendly. Preserve names, dates, and the intended meaning. If the recipient needs to act, make the next step easy to spot.

Return only the message, ready to paste.`,

  email: `Draft or revise an email to [recipient] about [purpose]. Use [facts or draft] and match [desired tone].

Include a short subject line, state the purpose early, and make any requested action and deadline clear when supplied. Preserve the facts and flag missing information that would change the message.

Return the subject line and a concise, ready-to-send email.`,

  natural: `Rewrite [text] in natural, conversational English for [audience]. Use [voice example or preferred level of formality] as a guide.

Keep my meaning, voice, and factual details. Choose familiar words and vary sentence length where it helps the text flow. Remove filler and generic phrasing.

Return the revised text in the original format.`,

  usecasedocs: `Document [use case] for [audience] using [implementation, requirements, or examples] as the source.

Cover the purpose, actors, preconditions, inputs, outputs, and main flow. Describe alternate paths, error handling, and dependencies where the source supports them. Add testable acceptance criteria.

Mark unresolved details as open questions and reference the relevant source files or requirements where available.`,

  technicaldocs: `Write technical documentation for [system or component] for [audience], based on [source material].

Explain the architecture, component responsibilities, interfaces, and data flow at the level the reader needs. Include operational constraints, failure behavior, and a concrete example when supported by the source.

Verify names, commands, and contracts against the supplied material. Identify assumptions and open questions, and cite the source files or sections that support key details.`,

  proposal: `Draft a professional proposal for [decision-maker or audience] to address [problem or opportunity]. Use [supporting evidence and constraints].

Summarize the problem and recommend an approach. Explain the expected benefits, deliverables, scope, trade-offs, and dependencies. Label estimates and assumptions so the reader can judge them.

Close with the decision needed and the proposed next steps. Keep the proposal brief enough to scan.`,

  translation: `Translate [source text] from [Spanish or English] into [English or Spanish] for [audience or locale].

Preserve the meaning, tone, formatting, names, and technical terminology. Adapt idioms where needed for the target audience. Flag only ambiguities that materially affect the translation.

Return the translated text, followed by any essential translation notes.`,

  grammar: `Proofread [text] in [language or regional spelling convention].

Correct spelling, grammar, and punctuation with minimal edits. Preserve the meaning, wording where possible, formatting, and the author's voice.

Return only the corrected text.`,

  tone: `Revise [text] for [audience or relationship] so it sounds [desired tone]. Preserve [phrases, facts, or intent that matter].

Adjust formality and directness to suit the situation. Keep the intended message and any requested action clear. Replace phrasing that could sound abrupt, vague, or overly formal.

Return the revised text without editing notes.`,

  visual: `Analyze [attached screenshot, interface, or chart] to answer [specific question]. Use [relevant product or data context] if provided.

Describe the visible evidence that supports your answer. For a chart, check labels, units, and scale before interpreting patterns. For an interface, identify the elements involved and describe their impact on the task.

State which details are unclear or unreadable and give a practical next step.`,

  daily: `Help me with [question or everyday task]. Use [relevant context] and aim for [desired level of detail].

Lead with the most practical answer. Add steps or an example if it makes the answer easier to use. State any assumption that would change your advice, and verify time-sensitive claims if reliable sources are available.

Tell me what remains uncertain if the available information cannot resolve it.`,

  routine: `Complete [small change or repetitive task] using [input or materials]. Follow [rules, scope, and output format].

Apply the instructions consistently and preserve unrelated content. Check the finished output against the requested format and verify any totals or repeated entries that matter.

Return the result and mention only exceptions or missing inputs that affect it.`,
};
