# AI Model & Prompt Advisor

**Version 4.0.0 · Smart Prompt Advisor**

AI Model & Prompt Advisor is an offline web app that suggests an AI model, a reasoning level, and an editable prompt for a selected task. It covers software development, AI and prompt engineering, writing, visual work, and everyday tasks.

## Features

- Model and reasoning suggestions that account for the task, difficulty, and priority.
- Twenty-one English prompt templates with editable placeholders and task-specific instructions.
- Separate copy actions for the recommendation and the prompt, with manual copy available when browser clipboard access is restricted.
- Quick Reference starting points, task-specific checks, and suggested alternatives.
- Responsive layouts, keyboard-accessible controls, and light and dark themes that follow the device preference.
- Local execution with HTML, CSS, and vanilla JavaScript. No build step, backend, API key, or network connection is required.

## Getting started

Open `index.html` in a modern browser. Keep the `css/` and `js/` directories alongside it so the page can load its local assets.

To preview the page over HTTP, run the following command from the project directory with Python 3 installed, then open `http://127.0.0.1:8000` in your browser.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

### Portable Windows app

Double-click `AI-Model-and-Prompt-Advisor-4.0.0.exe` to open the advisor in a dedicated window. The executable contains all web assets and uses an installed copy of Microsoft Edge or Google Chrome in app mode. No installer or connection is needed. The executable is unsigned, so Windows may show a publisher warning.

The companion `AI-Model-and-Prompt-Advisor-4.0.0.html` opens directly in a modern browser. It contains the same app in a single offline file and is useful on computers that restrict unsigned executables.

To build both files, run `.\desktop\build.ps1` from the project directory in PowerShell. The script uses the Windows .NET Framework compiler for the executable and writes both packages to `dist/`.

## Usage

1. Select a category and task, then pick the difficulty and priority that fit your work.
2. Read the model recommendation, reasoning level, and checks. Use **Copy recommendation** to capture the full suggestion.
3. Replace the bracketed fields in **Suggested prompt** with your context. Use **Copy prompt** to copy your current draft.
4. Choose **Restore default prompt** to reload the selected task's template. **Reset form** resets all selections and restores the starting prompt.

Difficulty and priority changes keep your edits. A different category or task loads a new template. Copy or save your draft before changing tasks, refreshing, or closing the page.

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html` | Main interface and inline SVG icon definitions |
| `css/styles.css` | Layout, controls, focus styles, and color themes |
| `js/models.js` | Categories, task metadata, model names, and recommendation rules |
| `js/prompts.js` | Editable default templates keyed by task ID |
| `js/app.js` | Form behavior, rendering, and clipboard handling |
| `desktop/Launcher.cs` | Windows launcher for the embedded web app |
| `desktop/build.ps1` | Builds the Windows executable and standalone HTML |
| `tests/browser.test.cjs` | Browser and recommendation regression tests |
| `CHANGELOG.md` | Version history |
| `gpt_model_selector_en_v4.html` | Earlier standalone draft used as the recommendation regression baseline |

The app uses classic deferred JavaScript scripts in dependency order so it can also start from a local file URL. To add a task, give it a unique ID in `js/models.js` and add a template with the same ID in `js/prompts.js`. When deliberately changing the number of tasks or the recommendation rules, update the corresponding regression expectations in the test suite.

## Testing

Use Node.js 22 or later and an installed Chromium-based browser. The suite uses Node's built-in test runner and starts a headless browser with a temporary profile. No npm install is required.

```sh
node --test tests/browser.test.cjs
```

If the test runner does not find your browser, set `BROWSER_PATH` to its executable. For example, in PowerShell:

```powershell
$env:BROWSER_PATH = 'C:\path\to\chrome.exe'
node --test tests/browser.test.cjs
```

The suite compares all task, difficulty, and priority combinations with the standalone draft, which uses the v3.0 recommendation rules. It also checks template coverage, editing, reset, clipboard responses, keyboard focus, accessible names, theme contrast, and responsive widths. Clipboard API responses are simulated in the browser so automated tests leave the system clipboard untouched.

## Limitations

- Model names and reasoning options reflect configurable guidance inherited from the selector. Availability varies by AI product and account. Evaluate suggestions on representative tasks.
- The tool provides prompt templates. It does not submit prompts, run models, or score their outputs.
- Drafts are temporary. Reloading the page clears them.
- Clipboard permission depends on the browser and launch context. If automatic copying fails, the app selects the text so you can copy it manually.

## Roadmap

- Explore an opt-in way to save drafts locally.
- Add more examples for tailoring templates to different audiences and formats.
- Expand browser and assistive technology coverage.

## Author

Created by **Brendita**.
