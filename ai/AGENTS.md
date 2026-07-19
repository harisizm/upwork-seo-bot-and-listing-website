# AI Operating Manual (AGENTS.md)

Every new AI session should read this first. This session is part of a series of AI sessions that may use different models than the current one and use different Google accounts at different times on different days.

---

## 📋 Project Rules

**Repository:** `One-Week-work-with-CEO-main`

**Scope:**
Only work on:
1. **Upwork SEO Bot**
2. **Listing Website**

*Do not modify unrelated modules.*

**Tech Stack:**
- Electron
- JavaScript
- Python
- PostgreSQL

---

## 🎯 Current Objectives

### Module 1 — Upwork SEO Bot

#### Task 2: AI Workflow — Build a New Feature Using Agentic AI (Live Coding)
- **Description:** Using the agentic AI workflow set up in Task 1, build one additional feature for the project end-to-end using AI-assisted development. You choose the feature — pick something that adds real value to the project. The purpose of this task is to evaluate how you use AI as a development tool — not just whether the feature works.
- **Requirements:**
  1. The entire coding session must be recorded in a Loom video — from prompt to working feature. No cuts, no pre-built code.
  2. The Loom must show you writing prompts to the AI agent, reviewing its output, correcting it when wrong, and iterating until the feature is complete.
  3. You must follow the workflow patterns described in the reference guide (`WORKFLOWS.md`).
- **Reference Material:** Workflows Guide: `WORKFLOWS.md`
- **Criteria:** Quality of prompts; handling of AI mistakes; speed/efficiency of loop; final feature functionality.
- **Note:** A feature built without a recorded Loom of the AI workflow will be treated as incomplete — even if the code works.
- **Done:** no (Codebase changes implemented, Loom recording remaining)

#### Task 3: Remove GitHub Repository Functionality
- **Description:** Remove the GitHub repository making functionality entirely from the existing codebase.
- **Done:** yes

#### Task 4: Remove Proxies
- **Description:** Remove all proxy configurations and related code from the project.
- **Done:** yes

#### Task 5: Migrate Database: MongoDB to PostgreSQL
- **Description:** Move the entire database from MongoDB to PostgreSQL. Ensure all existing data models and queries are updated.
- **Corruption & Recovery Proof (Required):** Complete column-drop proof verification recorded.
- **Done:** yes

#### Task 6: Fix ChatGPT Scraping Issue
- **Description:** Resolve the current issue with ChatGPT DOM scraping. Submit `diagnosis.md` and implement resilient tags (`section`/`article`) and typing state fallback elements.
- **Done:** yes

#### Task 7: Create 4 Database Tables
- **Description:** Create `jobs_selected`, `product`, `blog`, and `services` tables in PostgreSQL.
- **Done:** yes

#### Task 8: Create 2 Separate Prompts
- **Description:** Write, integrate, and consolidate ChatGPT prompts for blog and services generation.
- **Done:** yes (Integrated into a single consolidated prompt yielding 4 formatted code blocks)

---

### Module 2 — Listing Website

#### Task 1: Create Listing Website
- **Description:** Build a separate listing website with its own database displaying jobs, products, blogs, and services publicly.
- **Done:** yes

#### Task 2: Create Cron Job
- **Description:** Set up a watermark-based sync cron running inside the Next.js backend, maintaining watermarks and logging execution/error traces to `sync_audit_log`.
- **Done:** yes

#### Task 3: Display All Content
- **Description:** Ensure the website properly displays jobs, products, blogs, and services automatically from the synced database.
- **Done:** yes

---

> [!IMPORTANT]
> **DEVELOPMENT COMPLETED:** All software requirements under Module 1 and Module 2 are successfully coded, built, and compiled. The remaining action item is recording the Loom video demo showcasing the end-to-end execution of a campaign and sync loop.
