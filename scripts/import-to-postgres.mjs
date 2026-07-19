/**
 * PostgreSQL Data Import Script
 * Imports exported MongoDB JSON data into PostgreSQL tables.
 * Run with: node scripts/import-to-postgres.mjs
 * 
 * NOTE: Run AFTER storage.js has been updated and the app has been started once
 * (so that tables are created), or this script will create them itself.
 */

import pg from 'pg';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const EXPORT_DIR = join(__dirname, '..', 'mongodb-export');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'bitbash',
  user: 'postgres',
  password: 'haris123',
  max: 5,
});

function loadJson(filename) {
  const filepath = join(EXPORT_DIR, filename);
  if (!existsSync(filepath)) {
    console.log(`  ⚠️ File not found: ${filename}, skipping`);
    return [];
  }
  const data = JSON.parse(readFileSync(filepath, 'utf-8'));
  return Array.isArray(data) ? data : [];
}

async function importUpworkCampaigns() {
  const campaigns = loadJson('upworkCampaigns.json');
  console.log(`📦 Importing ${campaigns.length} upwork campaigns...`);

  for (const c of campaigns) {
    try {
      await pool.query(
        `INSERT INTO upwork_campaigns (
          id, name, category, upwork_search_input, scrape_job_urls, scrape_job_niche,
          account_group_id, gpt_account_id,
          time_coefficient, delay_between_repos, repos_per_hour,
          status, progress, results, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15,$16)
        ON CONFLICT (id) DO NOTHING`,
        [
          c.id, c.name, c.category || 'upwork',
          c.upworkSearchInput || null,
          c.scrapeJobUrls ? JSON.stringify(c.scrapeJobUrls) : null,
          c.scrapeJobNiche || null,
          c.accountGroupId || null, c.gptAccountId || null,
          c.timeCoefficient || 'balanced', c.delayBetweenRepos || 900000,
          c.reposPerHour || 4,
          c.status || 'Idle',
          JSON.stringify(c.progress || {}),
          JSON.stringify(c.results || []),
          c.createdAt || new Date().toISOString(),
          c.updatedAt || new Date().toISOString()
        ]
      );
    } catch (err) {
      console.error(`  ❌ Error importing campaign ${c.id}:`, err.message);
    }
  }
  console.log(`  ✅ Upwork campaigns imported`);
}

async function importGptAccounts() {
  const accounts = loadJson('gptAccounts.json');
  console.log(`📦 Importing ${accounts.length} GPT accounts...`);

  for (const a of accounts) {
    try {
      await pool.query(
        `INSERT INTO gpt_accounts (id, name, cookies, created_at, updated_at)
         VALUES ($1, $2, $3::jsonb, $4, $5) ON CONFLICT (id) DO NOTHING`,
        [a.id, a.name, JSON.stringify(a.cookies), a.createdAt, a.updatedAt]
      );
    } catch (err) {
      console.error(`  ❌ Error importing GPT account ${a.id}:`, err.message);
    }
  }
  console.log(`  ✅ GPT accounts imported`);
}

async function importProcessedJobs() {
  const jobs = loadJson('processedJobs.json');
  console.log(`📦 Importing ${jobs.length} processed jobs...`);

  let imported = 0;
  for (const j of jobs) {
    try {
      await pool.query(
        `INSERT INTO processed_jobs (id, title, normalized_title, description, campaign_id, niche, repo_url, upwork_job_url, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [j.id, j.title, j.normalizedTitle, j.description, j.campaignId, j.niche, j.repoUrl, j.upworkJobUrl, j.createdAt]
      );
      imported++;
    } catch (err) {
      console.error(`  ❌ Error importing job ${j.id}:`, err.message);
    }
  }
  console.log(`  ✅ ${imported} processed jobs imported`);
}

async function importDataToExport() {
  const items = loadJson('dataToExport.json');
  console.log(`📦 Importing ${items.length} data-to-export records...`);

  let imported = 0;
  for (const d of items) {
    try {
      await pool.query(
        `INSERT INTO data_to_export (id, campaign_id, title, description, topics, readme, category, platform_domain, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [
          d.id, d.campaignId, d.title, d.description,
          JSON.stringify(d.topics || []), d.readme,
          d.category, d.platformDomain || 'None', d.createdAt
        ]
      );
      imported++;
    } catch (err) {
      console.error(`  ❌ Error importing export data ${d.id}:`, err.message);
    }
  }
  console.log(`  ✅ ${imported} data-to-export records imported`);
}

async function importLogs() {
  const logs = loadJson('logs.json');
  console.log(`📦 Importing ${logs.length} logs (this may take a moment)...`);

  // Batch insert logs for performance
  let imported = 0;
  const batchSize = 500;

  for (let i = 0; i < logs.length; i += batchSize) {
    const batch = logs.slice(i, i + batchSize);
    const values = [];
    const placeholders = [];

    batch.forEach((l, idx) => {
      const base = idx * 6;
      placeholders.push(`($${base+1}, $${base+2}, $${base+3}, $${base+4}, $${base+5}, $${base+6})`);
      values.push(l.id, l.campaignId, l.level, l.message, l.timestamp, l.createdAt);
    });

    try {
      await pool.query(
        `INSERT INTO logs (id, campaign_id, level, message, timestamp, created_at)
         VALUES ${placeholders.join(', ')}
         ON CONFLICT (id) DO NOTHING`,
        values
      );
      imported += batch.length;
    } catch (err) {
      console.error(`  ❌ Error importing log batch at index ${i}:`, err.message);
    }

    if ((i + batchSize) % 10000 === 0 || i + batchSize >= logs.length) {
      console.log(`  ... ${Math.min(i + batchSize, logs.length)}/${logs.length} logs processed`);
    }
  }
  console.log(`  ✅ ${imported} logs imported`);
}

async function main() {
  console.log('🔌 Connecting to PostgreSQL...');

  try {
    const client = await pool.connect();
    client.release();
    console.log('✅ Connected to PostgreSQL');

    await importUpworkCampaigns();
    await importGptAccounts();
    await importProcessedJobs();
    await importDataToExport();
    await importLogs();

    console.log('\n✅ All data imported successfully!');
  } catch (error) {
    console.error('❌ Import failed:', error.message);
  } finally {
    await pool.end();
    console.log('👋 PostgreSQL connection closed');
  }
}

main();
