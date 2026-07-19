# Project Overview

Whenever the AI session starts or loses context, it must read this file.

## Core Information

**Main Repository:**
One-Week-work-with-CEO

**Primary Module:**
Upwork SEO Bot

---

## Current Flow

```mermaid
graph TD
    A[Upwork Search] --> B[Job Scraping]
    B --> C[Viability Prompt]
    C --> D[ChatGPT Yes/No]
    D --> E[jobs_selected]
    E --> F[Electron App: Manage Campaigns & trigger job fetching]
    F --> G[Primary PostgreSQL DB: bitbash]
    G --> H[Consolidated Prompt: Products, Blogs, Services]
    H --> I[Sync Cron Task: Watermarks & Audit Log]
    I --> J[Public Website DB: listing_website]
    J --> K[Next.js App UI: Display listings & detail pages]
```

*Note: The GitHub repository creation and proxy features have been fully removed. The application now saves generated products, blogs, and services directly to PostgreSQL tables, which are synced to the listing website.*

---

## Databases

**Active Database Engine:**
PostgreSQL (running locally on port 5432)

- **Module 1 DB:** `bitbash` (stores campaign details, GPT accounts, logs, scraped jobs, and selected viable items with their corresponding products, blogs, and services).
- **Module 2 DB:** `listing_website` (stores synced public jobs, products, blogs, and services, tracking progress using watermarks and audit logs).
