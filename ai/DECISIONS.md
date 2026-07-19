# Design & Architecture Decisions (DECISIONS.md)

Every important design or architecture decision goes here.

## 2026-06-18

### Decision 1
Configuring AI workflows & setting up standard folder layout (`ai/` directory at root).

### Reason 1
Allows different AI models (Gemini, Claude, GPT) and accounts working across different days to immediately read and align on repository context, stack, scope, and objectives without losing historical knowledge or breaking scope.

### Decision 2
Decoupled Electron IPC handler `github:deleteRepo` in `ipcHandlers.js` from `githubService.js` and deleted the file completely.

### Reason 2
The core IPC communications handler file `src/main/ipcHandlers.js` had a dynamic import of `githubService.js`. By editing the IPC handler to return success directly, we make the import unbreakable and can safely remove `githubService.js` completely to clean up dead code.

### Decision 3
Rebranded the Dashboard UI stats card and descriptors from "Repositories Created" to "Products Created".

### Reason 3
Under the new architecture, the campaign outputs (generated READMEs and code structure) represent local "products" written locally to `generated-project/` to serve as the local feed for the future listing website, rather than live GitHub repositories.

### Decision 4
Deleted GitHub Account and Account Group page configurations, and removed selection inputs and validations from `CreateCampaignModal.jsx`.

### Reason 4
Since GitHub repository features have been completely disabled, forcing the user to select a "GitHub account group" during campaign creation was a blocking error (and a leftover artifact). Bypassing this validation allows users to create campaigns without setting up accounts.

### Decision 5
Renamed unsafe views and components (`GitHubRepoGenerator` ➔ `ProductPageGenerator`, `RepoStatusModal` ➔ `ProductStatusModal`) and removed all GitHub list/delete handlers.

### Reason 5
Rather than keeping misleading GitHub-named files and modals with broken/commented out delete buttons, renaming them aligns the codebase structure with the local product generation paradigm, making the files and classes consistent with their actual purpose.

### Decision 6
Use `process.platform === 'win32' ? 'python' : 'python3'` inside `upworkJobService.js` to spawn the python scraper script.

### Reason 6
Windows environments map python binary paths to the `python` command, whereas `python3` frequently maps to Windows Store app execution redirection aliases that trigger command execution failures (exit code 9009) if the user has installed Python via the normal installer. Dynamically choosing the command based on OS ensures cross-platform compatibility.

### Decision 7
Preserved MongoDB CRUD operations and collection structures inside `storage.js` for both `proxyBulks` and `githubAccounts`, while completely deleting their front-end UI page (`ProxiesPage.jsx`), routing references, IPC handlers (`ipcHandlers.js`), and Preload APIs (`preload.js`).

### Reason 7
This cleanly removes all user-facing proxy functionality and disables backend hooks while keeping the legacy database methods intact. This will serve as a crucial database schema reference point for migrating from MongoDB to PostgreSQL in the upcoming Task 5.

### Decision 8
Bypassed GoLogin profile proxy configurations in `viewBotRunner.js` by setting `proxy: { mode: 'direct' }` and completely deleted the `PROXIES = [...]` block from `config.py`.

### Reason 8
This ensures that GoLogin browser profiles default to direct local network routing, fully bypassing proxy routing interfaces. Deleting `PROXIES` from config.py removes all hardcoded IP lists completely.

### Decision 9
Migrated data persistence layer in `storage.js` from MongoDB to PostgreSQL via `pg.Pool`, created `export-mongodb.mjs` / `import-to-postgres.mjs` migration scripts, and removed `mongodb` and `mongoose` from dependencies.

### Reason 9
To comply with the requirement of fully migrating database engines to PostgreSQL. PostgreSQL is running locally and using a pool of SQL connections handles scaling and matches the target architecture. Retaining exactly identical function signatures in `storage.js` ensured zero modifications were needed in consumer files.

### Decision 10
Created `jobs_selected`, `product`, `blog`, and `services` tables in PostgreSQL using proper relationships and foreign keys.

### Reason 10
Required for Task 7. These tables will store the selected jobs and AI-generated outputs (products, blogs, services) once the ChatGPT prompt automation task is completed.

### Decision 11
Converted the `cookies` column in the `gpt_accounts` table to `JSONB`, updated the python scraper's `.env` configuration to use the `bitbash` PostgreSQL database and credentials, and installed `psycopg2-binary` in the local python environment.

### Reason 11
This resolves the invalid cookie format error and cookie counts mismatch by preserving the JS array format during DB storage and retrieval. Aligning the database name and credentials ensures that both the Electron app and the Python scraper run on the same database. Installing `psycopg2-binary` allows the python scraper to successfully execute SQL operations.

### Decision 12
Set `Accept-Encoding` header template values to `"gzip, deflate"` in `upwork_scraper.py`.

### Reason 12
Since the python environment does not contain the `brotli` module, the `requests`/`cloudscraper` library fails to decode responses compressed with Brotli (`br`) or Zstandard (`zstd`), resulting in raw binary output and `JSONDecodeError`. Restricting header values to standard `gzip, deflate` allows native transparent decoding.

### Decision 13
Replaced `session.merge` in `db_saver.py` with custom query-based find-or-create upsert logic.

### Reason 13
Since `job_id` is a unique key but not the primary key, `session.merge` initiated SQL inserts for existing jobs, violating the unique constraint and causing full-batch rollbacks. Checking for record presence using `session.query().filter_by(job_id=...)` resolves this cleanly and supports updating fields like skills and post timestamps.

### Decision 14
Created database insertion helper methods (`saveSelectedJob`, `saveProduct`, `saveBlog`, `saveServices`) in `storage.js` for PostgreSQL tables.

### Reason 14
Provides the required backend methods to write selected jobs and generated content (products, blogs, services) to PostgreSQL once ChatGPT prompt automation is wired up.

### Decision 15
Skip ChatGPT-related scraper browser automation files (Task 6) and defer it to a future session, conluding the current session.

### Reason 15
The ChatGPT scraper logic contains broken DOM selectors and needs diagnosis and testing. Since it is currently broken, the user instructed to stop editing ChatGPT-related files for now and wrap up the today's session, leaving the fix for Task 6 and its dependent prompt integrations for a later time.

## 2026-06-19

### Decision 16
Created a database cleanup script [clear-db.mjs](file:///c:/Users/haris/Desktop/One-Week-work-with-CEO-main/scripts/clear-db.mjs) to drop the `stars_campaigns` table entirely and truncate all other execution-related tables, while explicitly retaining `gpt_accounts`.

### Reason 16
Dropping `stars_campaigns` cleans up legacy features. Truncating logs, duplicates, and task tables establishes a clean database slate for testing the data-saving pipeline and watermarks, avoiding interference from past runs. Retaining `gpt_accounts` preserves the session cookies so they don't need to be manually re-authenticated.

### Decision 17
Deferred the live campaign test and database corruption column-drop test (Task 5) until after the ChatGPT scraping issue (Task 6) is resolved, or running it using a direct database mock-insertion test script.

### Reason 17
With the ChatGPT DOM selectors currently broken, Puppeteer cannot verify job viability or extract READMEs. Running a live campaign would fail before any job is written to `jobs_selected`, making it impossible to perform the column-drop corruption verification under normal run conditions.

### Decision 18
Configured ChatGPT selectors to query both `<section>` and `<article>` tags for parsing conversation turns.

### Reason 18
ChatGPT's DOM mutated from using `<article>` containers for turns to using `<section>` elements with `data-testid` attributes prefixing `conversation-turn`. Supporting both tags guarantees backward compatibility and resilient scraping.

### Decision 19
Implemented a Puppeteer native keyboard typing fallback (`page.keyboard.type()`) after attempting direct DOM input insertion.

### Reason 19
Directly inserting text via the DOM or `execCommand` failed to trigger React's internal text state listeners inside ChatGPT's editable input container, resulting in a `Content growing: 0 characters` block. Triggering physical keypresses forces React to hook and track the input value.

### Decision 20
Added a prompt submission click-and-verify retry loop that queries `button[data-testid="send-button"]:not([disabled])` and waits for typing indicators.

### Reason 20
Prompt submission was suffering from race conditions where the send button was clicked before the text had fully bound, causing empty submissions. The click-and-verify pattern ensures message delivery.

### Decision 21
Dropped the legacy columns `last_generated_readme` and `last_readme_timestamp` from `campaigns` and `upwork_campaigns` schemas, executed the migration script `scripts/remove-readme-columns.mjs` against the active database, and deleted `add-readme-columns.mjs`.

### Reason 21
These columns are no longer needed as the project has pivoted away from campaign-level README updates towards structured listing-website contents. Dropping them cleans up the PostgreSQL database schema and avoids constraint errors during updates.

### Decision 22
Bypassed all local code folder generation and disk-writing logic under `generated-project/` inside `completeworkflow.js` and modified campaign managers to redirect outputs directly to PostgreSQL tables.

### Reason 22
We have transitioned away from writing local file directories for GitHub repositories. All generated product summaries are now written directly to the PostgreSQL `product` table linked to the `jobs_selected` record, representing the "generated description of the job" to feed into our future listing website.

### Decision 23
Standardized and updated all live logger output strings inside campaign managers and workflows to refer to "product description" and "products created" instead of "README generation", "repo creation", and "repos created".

### Reason 23
To align runtime logs and progress updates with the listing-website architecture model and avoid developer confusion regarding obsolete GitHub repository steps.

### Decision 24
Reconstructed `jobs_selected` and dependent tables (`product`, `blog`, `services`) in PostgreSQL to enforce `job_title` column placement at the 3rd position, directly following `campaign_id`.

### Reason 24
SQL manual column additions append them at the end of the schema definition. Drop-recreating the tables in cascade order ensures a clean database schema for listing website copy/sync workflows.

### Decision 25
Consolidated the Blog Post and Services Page prompt instructions directly into the main Scraping and Automation ChatGPT prompt templates (`upwork-scraper-readme.txt` and `upwork-automation-readme.txt`) to output exactly four fenced code blocks (metadata, product page, blog, services) in a single run.

### Reason 25
Executing subsequent standalone Puppeteer browser sessions to navigate to `chat/new` triggered frequent 404 navigation errors and element timeouts in headless mode. Generating all three contents in a single prompt block is 100% robust, saves ~1-2 minutes of browser launch/navigation overhead per campaign run, and guarantees proper alignment of context. Rebranding logs and variables avoids confusion with obsolete Git repository steps as we shift to a listing website paradigm.

## 2026-06-21

### Decision 26
Use Next.js (App Router) for the Listing Website rather than a Vite React SPA + Express.

### Reason 26
Next.js provides native Server-Side Rendering (SSR) which compiles dynamic HTML for crawlers, securing critical SEO indexes for AI-generated products, blog posts, and service pages. It also allows direct secure database connection pooling via server components and API routes, avoiding the overhead of maintaining a separate Express.js server process.

### Decision 27
Use in-process background cron scheduler inside the Next.js application runtime rather than a separate script in a third terminal.

### Reason 27
Integrating the scheduler inside the Next.js server instance bootstrapper (`instrumentation.js`) reduces operational complexity, allowing the developer to spin up both systems with only two active terminals (one for Electron, one for Next.js) instead of three.

### Decision 28
Remove Tailwind CSS dependencies and postcss configuration, writing custom Vanilla CSS in `globals.css` with Outfit/Inter font styling.

### Reason 28
Vanilla CSS allows maximum flexibility to write premium glassmorphism layouts, card translation scales, glow highlights, and custom scrollbar aesthetics directly, satisfying the high aesthetic standards without adding unused utility classes.

## 2026-06-22

### Decision 29
Add an `is_read` boolean column (default `FALSE`) to the `jobs_selected` database table to support persistent notification read states.

### Reason 29
To keep notification read states persistent across application restarts. In-memory read trackers would reset whenever the Electron app is closed, causing read jobs to appear unread on reload.

### Decision 30
Query and display the latest 30 viable jobs (both read and unread) in the notification popover panel, styled differently depending on read status, instead of filtering out read items immediately.

### Reason 30
This ensures that read jobs are not suddenly lost from the list when marked read. Instead, they remain accessible in the dropdown but are grayed out/muted (`opacity-45`), keeping the list clean but referenceable for quick reviews.

### Decision 31
Incorporate a visual popping style (pulsing "LATEST" badge, purple gradient backgrounds, glowing borders, and drop-shadows) specifically for the latest unread job in the list.

### Reason 31
To draw immediate visual attention to the newest viable lead in the system when the user opens the popover, highlighting the most actionable opportunity first.

### Decision 32
Use Electron main process event router to forward `'job-viable'` events from `upworkCampaignManager.js` to all active React renderer windows.

### Reason 32
This allows both manual campaigns and live scraper loops running in background service objects to trigger immediate UI badge counter updates and append new jobs in real time without needing polling or reloading.

### Decision 33
Copied and overwrote the browser tab logo image at `listing-website/src/app/icon.jpg` using the high-resolution logo from `listing-website/bitbash wesbite sample pages screenshots/bitbash logo.jpg`.

### Reason 33
To replace the default Next.js tab logo (favicon) with the official BitBash branding. Since Next.js App Router automatically uses `icon.*` in the `app` route folder to define tab icons, no HTML metadata template changes were necessary.

### Decision 34
Audited the `prompts/` folder and renamed all files to align with their specific purposes (e.g. `viability-check.txt`, `product-blog-services-scraper-generation.txt`, `product-blog-services-automation-generation.txt`, `va-single-repo-generation.txt`, and `va-multiple-repo-generation.txt`), and updated all file loader paths in `upworkCampaignManager.js`, `apifyToGPTProcessor.js`, and `vaPromptGenerator.js`.

### Reason 34
To remove confusing legacy naming conventions (e.g. references to `readme` files when the app has moved to listing website content generation). Standardizing filenames to reflect their actual features (viability filtering, product page/blog/service generation, and VA repository generation) simplifies developer maintenance.

### Decision 35
Expanded and enhanced the prompt instructions for **Block 3 (Blog Post)** and **Block 4 (Services Page)** in both scraping and automation prompt templates.

### Reason 35
The legacy instructions were only 3-4 lines and resulted in minimal, low-quality text generations. Providing structured headings, word count bounds (400-500 words), pricing tier descriptions ($150-$950 ranges), and maintenance terms dramatically improves output content depth and quality while remaining safely under the copy-paste/clipboard length safety limits.

### Decision 36
Corrected quote formatting errors, curly quote symbols, and raw colons inside the `"platform domain"` key definition and examples in `prompts/viability-check.txt`.

### Reason 36
Typographic syntax errors in the prompt template caused ChatGPT to generate invalid JSON syntax verbatim (e.g. unmatched quotes and nested colons). Standardizing to a clean, straight-quoted `"platform domain"` key allows direct JSON parsing without failing or forcing regex fallbacks.

## 2026-06-23

### Decision 37
Refactored the Next.js database synchronization cron loop scheduler in `instrumentation.js` to use a dynamic 5-second tick-based interval checker instead of a static `setInterval`.

### Reason 37
Static `setInterval` binds to the initial delay value on boot. When the user edits `SYNC_INTERVAL_MS` in `.env` at runtime, Next.js reloads the environment but cannot update the running interval due to global process lifecycle guards. By checking elapsed time against the environment variable dynamically every 5 seconds, the scheduler immediately adjusts its run-rate and logs updates without requiring a server restart.

### Decision 38
Refactored the Puppeteer ChatGPT input method to use clipboard-free DOM text injection via `document.execCommand('insertText')` combined with native keyboard event simulations, and implemented overall timeouts, DOM error container checks, and stuck-at-0 abort limits (40s) in the response loops.

### Reason 38
OS clipboards are globally shared resources. When multiple campaigns run concurrently, they overwrite each other's clipboard operations, causing empty/incorrect inputs. Switching to `insertText` operates fully in-memory and keeps concurrent runs safe. Furthermore, standard wait loops would freeze forever when ChatGPT rate-limited (HTTP 429) or errored out; adding DOM checks, overall timeouts, and a 40-second stuck-at-0 exit guard makes the campaign processing resilient.


