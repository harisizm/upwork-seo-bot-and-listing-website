# System Architecture (ARCHITECTURE.md)

This file contains the detailed technical structure of the **Upwork SEO Bot** and the public **Listing Website**.

---

## 🏛️ System Component Breakdown

```mermaid
graph TD
    subgraph "Desktop Client (Module 1)"
        A[Electron App UI] <--> B[IPC Handlers]
        B <--> C[PostgreSQL Storage: bitbash]
        B --> D[Python Scraper Engine]
        B --> E[Puppeteer ChatGPT Automation]
    end

    subgraph "Public Website (Module 2)"
        F[Next.js App Server] <--> G[PostgreSQL Storage: listing_website]
        F <--> H[Public Web UI]
        F --> I[Integrated Background Sync Scheduler]
    end

    C -- "Synced via Cron Task (Task 2)" --> G
```

---

## 💻 Tech Stack & Roles

### 1. Electron Frontend (Module 1 UI)
* **Framework:** Electron with React & Vanilla CSS.
* **Role:** Serves as the operator control center. Initiates automated job leads campaigns, configures search queries, manages ChatGPT cookie setups, and shows real-time campaign run stats.

### 2. Scraper & AI Backend
* **Python Scraper:** Spawns Python processes from the Node layer to search Upwork utilizing GraphQL queries (`visitorJobSearch`). Handles Brotli-compliant gzip request headers.
* **Puppeteer Automation:** Drives headless Chrome sessions to interact with `https://chatgpt.com/`. Sanitizes DB cookies, uses clipboard-free DOM text injection (`insertText`), and triggers keypress events to feed prompts without OS clipboard collisions. Includes strict timeouts (90s / 120s), 40-second stuck-at-0 abort checks, and DOM error container monitoring to prevent infinite hangs.

### 3. Next.js Public Website (Module 2 UI)
* **Framework:** Next.js (App Router) with custom Vanilla CSS layouts.
* **Role:** Renders public SEO-friendly listings of jobs, product specifications, marketing blog posts, and freelance service details.
* **Database Driver:** `pg` (node-postgres) connection client pools.
* **Markdown Parser:** `markdown-it` translates generated markdown files safely into HTML templates.

---

## 🗄️ Database Architecture

The system operates on **two distinct PostgreSQL databases** to keep operator processes segregated from public traffic:

1. **Primary Database (`bitbash`):**
   * Stores Electron configurations, logs, GPT account cookies, scraping caches, and target selected leads alongside their generated specs (`jobs_selected`, `product`, `blog`, `services`).
   * Deduplicates leads using a Levenshtein comparison function matching at >= **85%** similarity.

2. **Listing Database (`listing_website`):**
   * Hosts the synchronized listings data displayed publicly on the Next.js web application.
   * Leverages watermark synchronization logic (`sync_watermarks`) and sync run audits (`sync_audit_log`) in the syncing cron job.

---

## 🤖 ChatGPT Prompt Strategy

Instead of launching multiple Puppeteer sessions to query ChatGPT separately for each generated asset, the system employs **Consolidated Prompts**:
* **Input:** A single merged prompt instruction containing specifications for:
  1. Product descriptions.
  2. SEO blog posts.
  3. Services pricing configurations.
* **Output:** A single ChatGPT response containing exactly four delimited code blocks (metadata SQL, product markdown, blog markdown, and services markdown).
* **Parser:** Parses blocks sequentially to save them in a transaction inside the `product`, `blog`, and `services` tables.
