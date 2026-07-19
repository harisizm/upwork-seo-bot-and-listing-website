const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'listing_website',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'haris123',
});

async function main() {
  try {
    const { rows } = await pool.query('SELECT content FROM product LIMIT 1');
    if (rows.length > 0) {
      const raw = rows[0].content;
      console.log('--- RAW DB SUBSTRING ---');
      const dirIndex = raw.indexOf('Directory Structure');
      if (dirIndex !== -1) {
        console.log(JSON.stringify(raw.substring(dirIndex, dirIndex + 300)));
      } else {
        console.log('Directory Structure not found in raw content');
      }
    }
  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}

main();
