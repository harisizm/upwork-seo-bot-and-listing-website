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
    const { rows } = await pool.query('SELECT * FROM gpt_accounts');
    console.log('Total GPT accounts in database:', rows.length);
    for (const r of rows) {
      console.log(`\nID: ${r.id}`);
      console.log(`Name: ${r.name}`);
      console.log(`Type of cookies field: ${typeof r.cookies}`);
      console.log(`Cookies value length: ${r.cookies ? r.cookies.length : 'null'}`);
      console.log(`Cookies preview: ${String(r.cookies).substring(0, 150)}`);
    }
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

main();
