# Prompt History (PROMPT_HISTORY.md)

Logs of significant prompts used in each session. Detailed logs for specific days are stored inside the [prompt-logs/](file:///c:/Users/haris/Desktop/One-Week-work-with-CEO-main/ai/prompt-logs) directory.

---

## 2026-06-18

**Model:** Gemini 3.5 Flash (High)

**Objective:**
Set up the AI workflow documentation structure in the repository root.

**Prompt:**
*(See user input requesting creation of the `ai/` folder structure, files, rules, objectives, context flow diagram, and screenshot directory)*

**Summary:**
Created:
- `ai/AGENTS.md` (AI operating manual, objectives)
- `ai/AI_SETUP.md` (AI specifications)
- `ai/AI_WORKFLOW.md` (Execution phases & prompts)
- `ai/PROJECT_CONTEXT.md` (High-level architecture and data flows)
- `ai/ARCHITECTURE.md` (System components list)
- `ai/TASK_TRACKER.md` (Checklist of tasks)
- `ai/DECISIONS.md` (Architecture decisions log)
- `ai/HANDOFF.md` (State, progress, and next steps)
- `ai/SESSION_LOG.md` (Daily journal)
- `ai/PROMPT_HISTORY.md` (Prompt tracker reference)
- Directory `ai/prompt-logs/` (Separated log markdown files)
- Directory `screenshots/` at root (For feature task screenshots)

---

## 2026-06-19

**Model:** Antigravity (Advanced Agentic Coding)

**Objective:**
Fix ChatGPT scraping selectors and input states, bypass local file writes, and wire the consolidated browser prompts directly to PostgreSQL tables.

**Summary:**
- Resolved selector mismatches in `chatgptScraper.js` and `apifyToGPTProcessor.js` (queries both `<section>` and `<article>`).
- Resolved textarea value state binding issue in headless mode via Puppeteer native keyboard typing fallback.
- Consolidated product descriptions, blog posts, and services packages prompt generation into a single Puppeteer execution returning 4 code blocks.
- Saved content blocks directly to PostgreSQL tables `product`, `blog`, and `services` using generated UUIDs.
- Detailed log file: [2026-06-19_session_prompts.md](file:///c:/Users/haris/Desktop/One-Week-work-with-CEO-main/ai/prompt-logs/2026-06-19_session_prompts.md).

---

## 2026-06-21

**Model:** Gemini 3.5 Flash (High) / Antigravity

**Objective:**
Build Next.js Listing Website, implement background sync cron using watermarks and audit logs, and display all synced items publicly.

**Summary:**
- Proposed and implemented Next.js (App Router) with custom premium Vanilla CSS layouts.
- Integrated background synchronizer cron (`sync.js`) using watermark columns and audit log tracking.
- Programmed dynamic dynamic detail routing catch-all slug views (`[[...slug]]/page.js`).
- Detailed log file: [2026-06-21-gemini.md](file:///c:/Users/haris/Desktop/One-Week-work-with-CEO-main/ai/prompt-logs/2026-06-21-gemini.md).

---

## 2026-06-23

**Model:** Antigravity (Advanced Agentic Coding)

**Objective:**
Resolve Next.js environment reloading runtime sync cron interval lag, and address concurrent campaigns hanging on ChatGPT OS clipboard paste collisions and response generation errors.

**Summary:**
- Refactored Next.js `instrumentation.js` with a 5-second tick loop scheduler that reads `process.env.SYNC_INTERVAL_MS` dynamically at runtime, adjusting synchronization frequency on-the-fly without requiring server restarts.
- Removed all shared OS clipboard interactions (`execCommand('copy')`/`Ctrl+V`) from `apifyToGPTProcessor.js` and `upworkCampaignManager.js` to ensure parallel campaign runs do not collide.
- Integrated clipboard-free `document.execCommand('insertText')` DOM injection and space/backspace keypress nudging to force React editor state updates.
- Added strict response loop timeout guards (90s / 120s), 40s stuck-at-0 abort limits, and early checks for DOM error containers (rate limits/toast alerts) to prevent infinite hangs.
- Detailed log file: [2026-06-23-antigravity.md](file:///c:/Users/haris/Desktop/One-Week-work-with-CEO-main/ai/prompt-logs/2026-06-23-antigravity.md).

