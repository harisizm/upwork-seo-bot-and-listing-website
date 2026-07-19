import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'listing_website',
  user: 'postgres',
  password: 'haris123'
});

async function main() {
  try {
    console.log('🧹 Starting cleanup of listing_website database...');
    
    const tablesToDelete = [
      'services',
      'blog',
      'product',
      'jobs_selected',
      'sync_watermarks',
      'sync_audit_log'
    ];

    console.log(`Deleting data from tables: ${tablesToDelete.join(', ')}`);
    for (const table of tablesToDelete) {
      await pool.query(`DELETE FROM ${table}`);
    }
    // Reset serial primary key auto-increment for sync_audit_log
    await pool.query('ALTER SEQUENCE sync_audit_log_id_seq RESTART WITH 1');
    console.log('✅ listing_website database cleaned successfully!');
  } catch (err) {
    console.error('❌ Error cleaning listing_website database:', err);
  } finally {
    await pool.end();
  }
}

main();
