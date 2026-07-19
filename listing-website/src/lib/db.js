import { Pool } from 'pg';

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'listing_website',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'haris123',
});

// Helper to run query with client pool
export async function query(text, params) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log(`[Database Query] executed query in ${duration}ms`, { text, rowsCount: res.rowCount });
    return res;
  } catch (error) {
    console.error('[Database Query Error]', error);
    throw error;
  }
}

export default pool;
