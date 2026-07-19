const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'listing_website',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'haris123',
});

const jobs = [
  {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    campaign_id: 'upwork_python_scraper',
    job_title: 'Python Web Scraper & API Integration Developer',
    job_description: 'We need an experienced Python developer to build a robust scraper to extract product listings and pricing data from a target WooCommerce site. Must handle pagination, rate limits, and output data into a clean JSON/CSV format. Experience with Scrapy or BeautifulSoup is required. This is a small pilot with potential for ongoing maintenance.',
    budget: '$50.00/hr',
    viability: 'Yes',
    niche: 'Web Scraping',
    platform: 'WooCommerce',
    tool: 'Python Scrapy'
  },
  {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
    campaign_id: 'upwork_ai_saas',
    job_title: 'Next.js Frontend Developer for AI SaaS Dashboard',
    job_description: 'Looking for a skilled frontend developer to design and code a responsive dashboard for our AI-powered SaaS product. You will consume REST APIs, design interactive charts using Chart.js or Recharts, and implement smooth user interactions. Styling should be modern and sleek. Tailwind CSS preferred but custom styles also allowed.',
    budget: '$2,500.00',
    viability: 'Yes',
    niche: 'SaaS Dashboard',
    platform: 'Next.js',
    tool: 'React'
  },
  {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
    campaign_id: 'upwork_seo_blog',
    job_title: 'Content Writer & SEO Optimizer for Technical Blogs',
    job_description: 'We need a technical writer who can draft 3 SEO-friendly blog posts per week targeting software engineers and project managers. Topics will cover database migrations, cloud hosting, and AI workflows. You must perform keyword research and follow SEO guidelines (proper headings, meta descriptions, alt texts).',
    budget: '$150.00',
    viability: 'Yes',
    niche: 'SEO Writing',
    platform: 'WordPress',
    tool: 'ChatGPT'
  }
];

const products = [
  {
    id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380b11',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    content: `# ScrapeSync WooCommerce Data Agent

An automated data extraction tool tailored to monitor eCommerce listings and pricing metrics in real-time.

## Key Features
* **Rate-Limit Resilience:** Dynamically adjusts request delays to bypass Cloudflare and rate blocks.
* **WooCommerce Target Mapper:** Maps WooCommerce structures (tags, prices, attributes) automatically.
* **Auto-Exporter:** Pipelines output data to PostgreSQL or JSON formats directly.

## Deployment Setup
\`\`\`bash
git clone https://github.com/example/scrapescync-agent.git
cd scrapescync-agent
pip install -r requirements.txt
python main.py --target "https://target-store.com"
\`\`\`
`
  },
  {
    id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380b22',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
    content: `# Horizon AI Analytics Dashboard

A stunning, premium glassmorphism dashboard built using React and Next.js to monitor multi-agent execution telemetry.

## Visual Design Details
* **Glassmorphism Panels:** Utilizes custom HSL backdrop filters to provide a frosted-glass card feel.
* **Smooth Transitions:** Custom React hook-powered slide animations on routing.
* **Responsive Architecture:** Fully optimized for mobile screens, tablets, and 4K displays.
`
  },
  {
    id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380b33',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
    content: `# TechWrite SEO Optimizer

A dynamic toolkit designed for technical content creators to check heading hierarchy, meta tag integrity, and alt tag placement automatically.

## How it Helps
* Inspects semantic structures to ensure only one \`<h1>\` is defined per page.
* Resolves image tags missing appropriate \`alt\` descriptions.
* Measures text readability scores dynamically.
`
  }
];

const blogs = [
  {
    id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380c11',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    content: `# Why E-Commerce Pricing Crawlers Fail (and How to Fix Them)

In the highly competitive world of e-commerce, real-time intelligence is key. However, writing a simple script to fetch prices is no longer enough. Modern platforms deploy firewalls and anti-bot systems.

### Understanding Rate Limits
To build a resilient crawler, you must model request throttle coefficients. A static delay of 1 second is easily detected. Instead, use random jitter:
\`\`\`python
time.sleep(random.uniform(0.5, 2.5))
\`\`\`

### Structured Database Saving
Once the WooCommerce scraper is successful, save data dynamically using upsert patterns to maintain historical records of price changes.
`
  },
  {
    id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380c22',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
    content: `# Designing UI Dashboards That Users Love

Good dashboard design is about cognitive load reduction. If a user has to search for where their active campaigns are, your design has failed.

### Core Rules of Sleek Aesthetics
1. **Curated Color Palettes:** Never use plain red or plain green. Use HSL values with high contrast ratios.
2. **Dynamic hover states:** Give interactive buttons micro-animations so they feel tactile and responsive.
3. **Visual Hierarchy:** Guide the eye from summary cards to detailed lists.
`
  },
  {
    id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380c33',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
    content: `# The Ultimate Guide to Technical SEO in 2026

SEO is not just about keyword stuffing. It is about rendering speed, semantic structures, and responsive layouts. Learn how to optimize your Next.js application for search engine crawlers.

### Critical Milestones
* Optimize Server Components for initial HTML deliveries.
* Inject correct \`<title>\` and \`meta\` tags into every path.
* Achieve high lighthouse accessibility scores.
`
  }
];

const services = [
  {
    id: 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380d11',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    content: `# Custom Web Scraping & Data Extraction Services

Professional setup to automate WooCommerce data extraction and feed directly to your internal dashboards.

## Packages
1. **Tier 1 (Startup - $200):** Extraction of 1,000 product pages, clean CSV formatting.
2. **Tier 2 (Enterprise - $600):** Real-time monitoring loop, automatic database integrations, and Cloudflare bypass protection.

## Deliverables
- Fully commented Python codebase.
- Detailed integration guide.
`
  },
  {
    id: 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380d22',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
    content: `# Premium Next.js App Development

Design and development of sleek, glassmorphic dashboards using Next.js 15 for your SaaS applications.

## Tier Scopes
* **Standard ($1,200):** Dashboard with 5 responsive page views and 3 chart panels.
* **Premium ($3,000):** Full API routes integration, authentication flow, and interactive web sockets support.
`
  },
  {
    id: 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380d33',
    job_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
    content: `# High-Performance SEO Content Packages

SEO blog posts and landing pages designed to drive organic search traffic to your product.

## Pricing
* **Standard ($100 per post):** 1,200-word highly detailed article with custom graphics.
* **Premium ($350 per month):** 4 blog posts with keyword research and search console audits.
`
  }
];

async function seed() {
  const client = await pool.connect();
  try {
    console.log('[Seed] Starting database seed...');
    await client.query('BEGIN');

    // Create tables if they don't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS jobs_selected (
        id UUID PRIMARY KEY,
        campaign_id VARCHAR(255),
        job_title TEXT,
        job_description TEXT,
        budget TEXT,
        viability VARCHAR(10),
        niche TEXT,
        platform TEXT,
        tool TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS product (
        id UUID PRIMARY KEY,
        job_id UUID REFERENCES jobs_selected(id) ON DELETE CASCADE,
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS blog (
        id UUID PRIMARY KEY,
        job_id UUID REFERENCES jobs_selected(id) ON DELETE CASCADE,
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS services (
        id UUID PRIMARY KEY,
        job_id UUID REFERENCES jobs_selected(id) ON DELETE CASCADE,
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS sync_watermarks (
        table_name VARCHAR(50) PRIMARY KEY,
        last_synced_at TIMESTAMP NOT NULL
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS sync_audit_log (
        id SERIAL PRIMARY KEY,
        run_at TIMESTAMP DEFAULT NOW(),
        table_name VARCHAR(50),
        rows_synced INTEGER,
        error TEXT
      );
    `);

    // Clean old data
    await client.query('TRUNCATE TABLE services, blog, product, jobs_selected CASCADE');

    // Insert jobs
    for (const job of jobs) {
      await client.query(
        `INSERT INTO jobs_selected (id, campaign_id, job_title, job_description, budget, viability, niche, platform, tool)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [job.id, job.campaign_id, job.job_title, job.job_description, job.budget, job.viability, job.niche, job.platform, job.tool]
      );
    }

    // Insert products
    for (const prod of products) {
      await client.query(
        `INSERT INTO product (id, job_id, content) VALUES ($1, $2, $3)`,
        [prod.id, prod.job_id, prod.content]
      );
    }

    // Insert blogs
    for (const blog of blogs) {
      await client.query(
        `INSERT INTO blog (id, job_id, content) VALUES ($1, $2, $3)`,
        [blog.id, blog.job_id, blog.content]
      );
    }

    // Insert services
    for (const serv of services) {
      await client.query(
        `INSERT INTO services (id, job_id, content) VALUES ($1, $2, $3)`,
        [serv.id, serv.job_id, serv.content]
      );
    }

    await client.query('COMMIT');
    console.log('[Seed] Database seeded successfully with mock data!');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[Seed Error] Failed to seed database:', error);
  } finally {
    client.release();
    pool.end();
  }
}

seed();
