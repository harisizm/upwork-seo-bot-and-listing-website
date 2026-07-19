# Upwork SEO Bot & Listing Website

<div align="center">

**An end-to-end lead-generation and content-publishing pipeline: scrape live Upwork jobs, filter them with ChatGPT, auto-generate SEO content, and publish everything to a public listing website — automatically.**

[![Electron](https://img.shields.io/badge/Electron-32-47848F?logo=electron&logoColor=white)](https://electronjs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://reactjs.org)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)](https://nextjs.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://postgresql.org)
[![Python](https://img.shields.io/badge/Python-3.x-3776AB?logo=python&logoColor=white)](https://python.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

</div>

---

## 📖 Overview

This project was built during a one-week intensive sprint working directly with a CEO, and it consists of **two coordinated modules** plus a supporting scraper bot:

| Module | What it is | Stack |
|--------|-----------|-------|
| **Module 1 — Upwork SEO Bot** | Electron desktop app that runs scraping campaigns, filters job viability through ChatGPT, and generates SEO content (product pages, blogs, service pages) | Electron + React + Puppeteer + Python + PostgreSQL |
| **Module 2 — Listing Website** | Public, SEO-optimized Next.js website that displays the generated jobs, products, blogs, and services | Next.js 16 (App Router) + Vanilla CSS + PostgreSQL |
| **Upwork Discord Bot** | Standalone Python scraper engine that hunts live Upwork job listings and powers campaign data | Python + Discord + PostgreSQL |

The two modules run on **two separate PostgreSQL databases** (`bitbash` for the operator side, `listing_website` for the public side), connected by a **watermark-based background sync cron** that runs inside the Next.js server itself.

---

## 🔄 System Flow

```mermaid
graph TD
    A[Upwork Search] --> B[Job Scraping - Python GraphQL scraper]
    B --> C[Viability Prompt]
    C --> D[ChatGPT Yes/No filter via Puppeteer]
    D --> E[jobs_selected table]
    E --> F[Electron App: Manage campaigns & trigger job fetching]
    F --> G[(Primary PostgreSQL DB: bitbash)]
    G --> H[Consolidated Prompt: Product + Blog + Services]
    H --> I[Sync Cron Task: Watermarks & Audit Log]
    I --> J[(Public Website DB: listing_website)]
    J --> K[Next.js App: Public listings & detail pages]
```

### How a campaign run works

1. **Scrape** — The Electron app spawns a Python scraper process that queries Upwork's GraphQL API (`visitorJobSearch`) for jobs matching the campaign's search queries.
2. **Filter** — Each scraped job is passed through a **viability check prompt** sent to ChatGPT (driven by Puppeteer over `chatgpt.com` using session cookies — no API key required). ChatGPT answers with a structured JSON verdict.
3. **Persist** — Viable jobs land in the `jobs_selected` table, and a real-time **notification badge** pops in the app sidebar.
4. **Generate** — A single **consolidated prompt** asks ChatGPT to produce exactly four fenced code blocks in one response: metadata SQL, a product page, an SEO blog post, and a services/pricing page. The parser splits them and saves each to its own table (`product`, `blog`, `services`) in one transaction.
5. **Sync** — A cron scheduler embedded in the Next.js server copies new rows from `bitbash` to `listing_website` using `sync_watermarks` (so nothing is copied twice) and records every run in `sync_audit_log`.
6. **Publish** — The Next.js site renders everything as public, crawlable, SEO-headed listing and detail pages.

---

## 🏛️ Architecture

```mermaid
graph TD
    subgraph "Desktop Client (Module 1)"
        A[Electron App UI] <--> B[IPC Handlers]
        B <--> C[(PostgreSQL: bitbash)]
        B --> D[Python Scraper Engine]
        B --> E[Puppeteer ChatGPT Automation]
    end

    subgraph "Public Website (Module 2)"
        F[Next.js App Server] <--> G[(PostgreSQL: listing_website)]
        F <--> H[Public Web UI]
        F --> I[Integrated Background Sync Scheduler]
    end

    C -- "Watermark-based sync cron" --> G
```

### Key components

- **Electron frontend** — Operator control center: create/run campaigns, configure search queries, manage ChatGPT cookie sessions, watch live run stats and logs, and receive real-time viable-job notifications.
- **Python scraper** — Spawned from the Node layer; talks to Upwork GraphQL with Brotli-safe request headers (`gzip, deflate`) and saves via SQLAlchemy with find-or-create upsert logic.
- **Puppeteer ChatGPT automation** — Drives headless Chrome against `chatgpt.com`. Uses clipboard-free DOM text injection (`insertText`) so concurrent campaigns can't clobber each other's clipboard, plus hard timeouts (90 s/120 s), a 40-second stuck-at-0 abort guard, and DOM error-banner detection so runs never hang forever.
- **Next.js listing website** — App Router, server-rendered for SEO, custom Vanilla CSS design system (glassmorphism, Outfit/Inter fonts, hover animations), `markdown-it` for safe markdown → HTML rendering, and `pg` connection pooling.
- **Embedded sync scheduler** — Boots with the Next.js server via `instrumentation.js`. A 5-second tick loop re-reads `SYNC_INTERVAL_MS` from `.env` at runtime, so the sync cadence can be changed **without restarting the server**.
- **Deduplication** — Leads are deduplicated with a Levenshtein similarity comparison (≥ 85 % match = duplicate).

---

## 🗄️ Databases

Two PostgreSQL databases keep operator processes segregated from public traffic:

### `bitbash` (Module 1 — operator side)
| Table | Purpose |
|-------|---------|
| `upwork_campaigns` / `campaigns` | Campaign configs & run state |
| `gpt_accounts` | ChatGPT session cookies (stored as `JSONB`) |
| `jobs_selected` | Viable jobs picked by the ChatGPT filter (incl. `is_read` for notifications) |
| `product`, `blog`, `services` | AI-generated content, foreign-keyed to `jobs_selected` |
| logs / processed-jobs tables | Run history and scrape caches |

### `listing_website` (Module 2 — public side)
| Table | Purpose |
|-------|---------|
| Synced `jobs`, `products`, `blogs`, `services` | Public listing content |
| `sync_watermarks` | High-water marks preventing redundant copies |
| `sync_audit_log` | Audit record of every sync run |

---

## 📁 Repository Structure

```
.
├── src/                        # Module 1 — Electron app
│   ├── main/                   #   Main process (entry, IPC handlers, menu)
│   ├── renderer/               #   React UI (pages, components, campaign modals)
│   ├── services/               #   Campaign managers, ChatGPT scraper, storage (pg)
│   └── utils/                  #   Parsers & helpers
├── listing-website/            # Module 2 — Next.js public site
│   ├── src/app/                #   App Router pages (jobs, products, blogs, services)
│   ├── src/lib/                #   db.js, initDb.js (self-bootstrapping), sync.js
│   ├── src/instrumentation.js  #   Boot hook: DB validation + sync scheduler
│   └── scripts/                #   create-db.js, seed.js
├── upwork-discord-bot/         # Python scraper engine + Discord bot
├── prompts/                    # All ChatGPT prompt templates
│   ├── viability-check.txt
│   ├── product-blog-services-scraper-generation.txt
│   ├── product-blog-services-automation-generation.txt
│   └── va-*-repo-generation.txt
├── scripts/                    # DB migrations, MongoDB→Postgres import/export, utilities
├── ai/                         # AI-assisted development workflow (see below)
│   ├── PROJECT_CONTEXT.md      #   Project overview for AI sessions
│   ├── ARCHITECTURE.md         #   Technical architecture
│   ├── HANDOFF.md              #   Session-to-session handoff state
│   ├── DECISIONS.md            #   38+ logged architecture decisions with reasons
│   ├── TASK_TRACKER.md         #   Requirement checklists
│   ├── SESSION_LOG.md          #   Daily work journal
│   └── prompt-logs/            #   Raw prompt logs per session/tool
├── deliverables/               # Screenshots & proof-of-work per task
└── package.json                # Electron app root
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js 18+**
- **Python 3.10+** (with `psycopg2-binary`, installed via the bot's `requirements.txt`)
- **PostgreSQL** running locally on port `5432`
- A **ChatGPT account** (session cookies are used for automation — no OpenAI API key needed)

### 1. Set up the databases

```bash
# Create the two databases
createdb bitbash
createdb listing_website

# Create Module 1 tables
psql -d bitbash -f scripts/create-tables.sql
```

The listing website validates/creates its own schema automatically on boot (`src/lib/initDb.js`).

### 2. Run Module 1 — the Electron app

```bash
npm install

# Terminal 1: Vite dev server (renderer)
npm run dev:renderer

# Terminal 2: Electron shell
npm run dev
```

Then, inside the app: add a ChatGPT account (paste session cookies), create a campaign with your Upwork search queries, and run it.

### 3. Run Module 2 — the listing website

```bash
cd listing-website
npm install

# Configure DB connection + sync interval
# .env: PG connection vars for listing_website & bitbash, SYNC_INTERVAL_MS=60000

npm run db:create   # bootstrap DB (optional; also runs on boot)
npm run db:seed     # optional mock data for UI preview
npm run dev
```

The sync cron starts automatically with the server. Edit `SYNC_INTERVAL_MS` in `.env` at any time — the scheduler picks it up within 5 seconds, no restart needed.

### 4. Run the Upwork Discord bot (optional standalone scraper)

```bash
cd upwork-discord-bot
pip install -r requirements.txt
# configure .env (DISCORD_TOKEN, POSTGRES_URL, UPWORK creds, etc. — see config.py)
python main.py
```

---

## ✨ Notable Engineering Work

This repo represents a full week of intensive migration and feature work. Highlights (full log in [ai/DECISIONS.md](ai/DECISIONS.md) and [ai/TASK_TRACKER.md](ai/TASK_TRACKER.md)):

- **MongoDB → PostgreSQL migration** — Rewrote the entire persistence layer (`storage.js`) from Mongoose to `pg.Pool` with identical function signatures (zero consumer-file changes), plus export/import migration scripts.
- **Legacy feature removal** — Fully stripped GitHub repo-creation and proxy subsystems (UI pages, IPC handlers, services, Python config) and rebranded the pipeline around listing-website content.
- **ChatGPT scraping resilience** — Fixed DOM selector drift (`<article>` → `<section data-testid="conversation-turn">`), React-controlled input sync (native keyboard fallback), send-button race conditions (click-and-verify retry), and infinite hangs (overall timeouts + stuck-at-0 guards + error-banner detection).
- **Consolidated prompting** — Merged three separate generation passes (product, blog, services) into one prompt returning four fenced blocks, eliminating Puppeteer re-navigation 404s and saving 1–2 minutes per job.
- **Real-time notification system** — Sidebar badge + popover of the latest 30 viable jobs with persistent read state (`is_read` column), glowing "LATEST" highlight, quick-view modals, and IPC event broadcasting to all windows.
- **Runtime-tunable sync cron** — Tick-based scheduler that hot-reloads its interval from `.env` while running.

---

## 🤖 AI-Assisted Development Workflow

A distinctive part of this project is the [`ai/`](ai/) directory — a structured workflow that lets different AI coding assistants (Claude, Gemini, Antigravity) work across multiple days **without losing context**:

- **PROJECT_CONTEXT.md** is read at the start of every session for instant orientation.
- **HANDOFF.md** records exactly where work stopped and what's next.
- **DECISIONS.md** logs every architecture decision *with its reasoning* (38+ entries).
- **SESSION_LOG.md / prompt-logs/** journal each day's work and the raw prompts used.
- **AI_WORKFLOW.md** defines the 5-phase loop: Plan → Review → Build → Verify → Document.

This made multi-session, multi-model development seamless — any session can pick up precisely where the last one ended.

---

## 🔒 Security Notes

- Session cookies, database exports, and `.env` files are **excluded from this repository** via `.gitignore` (ChatGPT/Upwork cookies, MongoDB dumps containing tokens, bot credentials).
- ChatGPT cookies are stored locally in PostgreSQL (`gpt_accounts.cookies` as `JSONB`) — never commit them.
- Rotate any session cookie that expires or leaks; the app lets you paste fresh cookies per account in the UI.

---

## 📚 Additional Documentation

- [SETUP_GUIDE.md](SETUP_GUIDE.md) — detailed environment setup
- [QUICK_START.md](QUICK_START.md) — condensed run instructions
- [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md) — original project summary
- [INTERN_COMPLETE_GUIDE.md](INTERN_COMPLETE_GUIDE.md) — full task walkthrough
- [ai/ARCHITECTURE.md](ai/ARCHITECTURE.md) — deep technical architecture
- [CHANGELOG.md](CHANGELOG.md) — change history

---

## 📄 License

MIT — see [LICENSE](LICENSE).

---

<div align="center">

**Built in one week, documented every step of the way.**

</div>
