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
    console.log('🛠️ Running database type/table repair...');
    
    // Explicitly drop both table and type to resolve the pg_type duplicate name conflict
    await pool.query('DROP TABLE IF EXISTS stars_campaigns CASCADE;');
    await pool.query('DROP TYPE IF EXISTS stars_campaigns CASCADE;');
    
    console.log('✅ Dropped stars_campaigns table and type successfully.');
  } catch (err) {
    console.error('❌ Error during repair:', err);
  } finally {
    await pool.end();
  }
}

main();
