import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'bitbash',
  user: 'postgres',
  password: 'haris123'
});

async function main() {
  try {
    console.log('🧹 Starting cleanup of bitbash database...');
    
    const tablesToDelete = [
      'product',
      'blog',
      'services',
      'jobs_selected',
      'processed_jobs',
      'logs',
      'jobs'
    ];

    console.log(`Deleting data from tables: ${tablesToDelete.join(', ')}`);
    for (const table of tablesToDelete) {
      await pool.query(`DELETE FROM ${table}`);
    }

    console.log('🔄 Resetting campaign statistics and progress...');
    await pool.query(`
      UPDATE campaigns 
      SET status = 'Idle', 
          progress = '{"processed": 0, "total": 0}'::jsonb, 
          results = '[]'::jsonb
    `);
    await pool.query(`
      UPDATE upwork_campaigns 
      SET status = 'Idle', 
          progress = '{"processed": 0, "total": 0, "viable": 0, "nonViable": 0}'::jsonb, 
          results = '[]'::jsonb
    `);
    await pool.query(`
      UPDATE indexer_campaigns 
      SET status = 'Idle', 
          progress = '{"processed": 0, "total": 0}'::jsonb, 
          results = '[]'::jsonb, 
          error = NULL, 
          started_at = NULL, 
          completed_at = NULL
    `);
    await pool.query(`
      UPDATE view_campaigns 
      SET status = 'Idle', 
          progress = '{"completed": 0, "total": 1}'::jsonb, 
          results = '[]'::jsonb
    `);
    try {
      await pool.query(`
        UPDATE stars_campaigns 
        SET status = 'Idle', 
            progress = 0, 
            current_profile = 0, 
            total_profiles = 0, 
            stats = '{"successful": 0, "skipped": 0, "failed": 0}'::jsonb, 
            started_at = NULL, 
            completed_at = NULL, 
            stopped_at = NULL
      `);
    } catch (e) {
      // stars_campaigns may not exist or be active, safe to ignore
    }
    console.log('✅ Campaign statistics reset successfully!');
    console.log('✅ bitbash tables cleaned successfully (gpt_accounts preserved)!');
  } catch (err) {
    console.error('❌ Error cleaning bitbash database:', err);
  } finally {
    await pool.end();
  }
}

main();
