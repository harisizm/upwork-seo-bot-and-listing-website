import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'bitbash',
  user: 'postgres',
  password: 'haris123'
});

async function migrate() {
  console.log('🚀 Running database migration to drop legacy README columns...');
  try {
    await pool.query(`
      ALTER TABLE campaigns 
      DROP COLUMN IF EXISTS last_generated_readme,
      DROP COLUMN IF EXISTS last_readme_timestamp;
    `);
    console.log('✅ Dropped last_generated_readme and last_readme_timestamp from campaigns table.');

    await pool.query(`
      ALTER TABLE upwork_campaigns 
      DROP COLUMN IF EXISTS last_generated_readme,
      DROP COLUMN IF EXISTS last_readme_timestamp;
    `);
    console.log('✅ Dropped last_generated_readme and last_readme_timestamp from upwork_campaigns table.');
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
  } finally {
    await pool.end();
  }
}

migrate();
