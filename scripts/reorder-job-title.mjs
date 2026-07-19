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
  console.log('🚀 Starting column reordering for jobs_selected table...');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Drop foreign key constraints on dependent tables
    console.log('🔗 Dropping foreign key constraints from dependent tables...');
    await client.query('ALTER TABLE product DROP CONSTRAINT IF EXISTS product_job_id_fkey');
    await client.query('ALTER TABLE blog DROP CONSTRAINT IF EXISTS blog_job_id_fkey');
    await client.query('ALTER TABLE services DROP CONSTRAINT IF EXISTS services_job_id_fkey');

    // 2. Rename jobs_selected to a temp table
    console.log('📦 Renaming jobs_selected to jobs_selected_old...');
    await client.query('ALTER TABLE jobs_selected RENAME TO jobs_selected_old');

    // 3. Create the new jobs_selected table with job_title in the 3rd spot (index 2)
    console.log('✨ Creating new jobs_selected table with correct column order...');
    await client.query(`
      CREATE TABLE jobs_selected (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        campaign_id VARCHAR(255),
        job_title TEXT,
        job_description TEXT,
        budget TEXT,
        viability VARCHAR(10),
        niche TEXT,
        platform TEXT,
        tool TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // 4. Copy existing data if there's any
    console.log('📥 Copying data from jobs_selected_old to new jobs_selected...');
    await client.query(`
      INSERT INTO jobs_selected (
        id, campaign_id, job_title, job_description, budget, viability, niche, platform, tool, created_at
      )
      SELECT 
        id, campaign_id, job_title, job_description, budget, viability, niche, platform, tool, created_at
      FROM jobs_selected_old
    `);

    // 5. Restore foreign key constraints on product, blog, services
    console.log('🔗 Restoring foreign key constraints...');
    await client.query('ALTER TABLE product ADD CONSTRAINT product_job_id_fkey FOREIGN KEY (job_id) REFERENCES jobs_selected(id)');
    await client.query('ALTER TABLE blog ADD CONSTRAINT blog_job_id_fkey FOREIGN KEY (job_id) REFERENCES jobs_selected(id)');
    await client.query('ALTER TABLE services ADD CONSTRAINT services_job_id_fkey FOREIGN KEY (job_id) REFERENCES jobs_selected(id)');

    // 6. Drop the old table
    console.log('🗑️ Dropping jobs_selected_old table...');
    await client.query('DROP TABLE jobs_selected_old');

    await client.query('COMMIT');
    console.log('✅ Transaction committed successfully. Column reordered!');

    // 7. Verify column ordering and print it
    console.log('\n📊 Verifying final column order of jobs_selected:');
    const { rows } = await client.query(`
      SELECT column_name, ordinal_position, data_type
      FROM information_schema.columns
      WHERE table_name = 'jobs_selected'
      ORDER BY ordinal_position
    `);

    rows.forEach(col => {
      console.log(`  Position ${col.ordinal_position}: ${col.column_name} (${col.data_type})`);
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed and transaction rolled back:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
