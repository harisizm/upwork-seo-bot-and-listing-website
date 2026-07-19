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
});

async function main() {
  try {
    console.log('🔌 Connecting to PostgreSQL...');
    await pool.query('SELECT 1');
    console.log('✅ Connected to PostgreSQL');

    // 1. Drop existing gpt_accounts table
    console.log('💥 Dropping gpt_accounts table...');
    await pool.query('DROP TABLE IF EXISTS gpt_accounts CASCADE');

    // 2. Re-create gpt_accounts table with cookies as JSONB
    console.log('🏗️ Re-creating gpt_accounts table with JSONB column...');
    await pool.query(`
      CREATE TABLE gpt_accounts (
        id VARCHAR(255) PRIMARY KEY,
        name TEXT NOT NULL,
        cookies JSONB,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log('✅ gpt_accounts table recreated successfully');

    // 3. Re-import GPT accounts from mongodb-export/gptAccounts.json
    const filepath = join(EXPORT_DIR, 'gptAccounts.json');
    if (existsSync(filepath)) {
      const accounts = JSON.parse(readFileSync(filepath, 'utf-8'));
      console.log(`📦 Importing ${accounts.length} GPT accounts...`);

      for (const a of accounts) {
        await pool.query(
          `INSERT INTO gpt_accounts (id, name, cookies, created_at, updated_at)
           VALUES ($1, $2, $3::jsonb, $4, $5)`,
          [a.id, a.name, JSON.stringify(a.cookies), a.createdAt, a.updatedAt]
        );
        console.log(`  ✅ Imported GPT account: ${a.name} (ID: ${a.id})`);
      }
    } else {
      console.log('⚠️ mongodb-export/gptAccounts.json not found, skipping import');
    }

    console.log('\n🎉 DB migration complete!');
  } catch (err) {
    console.error('❌ Migration failed:', err);
  } finally {
    await pool.end();
  }
}

main();
