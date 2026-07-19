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
    const campaignsRes = await pool.query('SELECT id, name, gpt_account_id FROM upwork_campaigns');
    console.log('Campaigns in DB:');
    for (const c of campaignsRes.rows) {
      console.log(`- Campaign ID: "${c.id}", Name: "${c.name}", GPT Account ID: "${c.gpt_account_id}"`);
    }

    const accountsRes = await pool.query('SELECT id, name FROM gpt_accounts');
    console.log('\nGPT Accounts in DB:');
    for (const a of accountsRes.rows) {
      console.log(`- Account ID: "${a.id}", Name: "${a.name}"`);
    }
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

main();
