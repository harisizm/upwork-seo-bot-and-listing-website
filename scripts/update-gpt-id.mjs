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
    console.log('🔄 Checking GPT accounts...');
    const { rows } = await pool.query('SELECT * FROM gpt_accounts');
    
    if (rows.length === 0) {
      console.log('⚠️ No GPT accounts found.');
      return;
    }
    
    const targetId = '7E-G-PVKDs7FNGJhyBaa4';
    const currentId = rows[0].id;
    
    if (currentId === targetId) {
      console.log('✅ GPT account ID is already set correctly to:', targetId);
      return;
    }
    
    console.log(`Updating GPT account ID from "${currentId}" to "${targetId}"...`);
    await pool.query('UPDATE gpt_accounts SET id = $1 WHERE id = $2', [targetId, currentId]);
    console.log('✅ Update successful!');
  } catch (err) {
    console.error('❌ Error during update:', err);
  } finally {
    await pool.end();
  }
}

main();
