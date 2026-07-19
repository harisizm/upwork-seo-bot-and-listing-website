import pool from './db.js';

export async function initDatabase() {
  const client = await pool.connect();
  try {
    console.log('[Db Init] Bootstrapping listing_website database tables...');
    await client.query('BEGIN');

    // jobs_selected table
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

    // product table
    await client.query(`
      CREATE TABLE IF NOT EXISTS product (
        id UUID PRIMARY KEY,
        job_id UUID REFERENCES jobs_selected(id) ON DELETE CASCADE,
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // blog table
    await client.query(`
      CREATE TABLE IF NOT EXISTS blog (
        id UUID PRIMARY KEY,
        job_id UUID REFERENCES jobs_selected(id) ON DELETE CASCADE,
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // services table
    await client.query(`
      CREATE TABLE IF NOT EXISTS services (
        id UUID PRIMARY KEY,
        job_id UUID REFERENCES jobs_selected(id) ON DELETE CASCADE,
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // sync_watermarks table (Module 2 Task 2)
    await client.query(`
      CREATE TABLE IF NOT EXISTS sync_watermarks (
        table_name VARCHAR(50) PRIMARY KEY,
        last_synced_at TIMESTAMP NOT NULL
      );
    `);

    // sync_audit_log table (Module 2 Task 2)
    await client.query(`
      CREATE TABLE IF NOT EXISTS sync_audit_log (
        id SERIAL PRIMARY KEY,
        run_at TIMESTAMP DEFAULT NOW(),
        table_name VARCHAR(50),
        rows_synced INTEGER,
        error TEXT
      );
    `);

    await client.query('COMMIT');
    console.log('[Db Init] Database tables verified & bootstrapped successfully!');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[Db Init Error] Failed to bootstrap database tables:', error);
  } finally {
    client.release();
  }
}
