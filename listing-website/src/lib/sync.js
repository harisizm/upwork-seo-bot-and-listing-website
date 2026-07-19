import pg from 'pg';
import pool from './db.js';

const { Pool } = pg;

// Helper to convert Date object to local timezone-naive timestamp string (YYYY-MM-DD HH:MM:SS.MS)
function formatLocalTimestamp(date) {
  const pad = (n) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const MM = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${yyyy}-${MM}-${dd} ${hh}:${mm}:${ss}.${ms}`;
}

// Helper to log with exact campaign-like timestamps: [DD/MM/YYYY, HH:MM:SS pm] [Sync Cron] message
function logSync(msg, type = 'info') {
  const now = new Date();
  const formattedDate = now.toLocaleDateString('en-GB'); // DD/MM/YYYY
  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).toLowerCase(); // hh:mm:ss pm
  
  const timestamp = `${formattedDate}, ${formattedTime}`;
  
  if (type === 'error') {
    console.error(`[${timestamp}] [Sync Cron] [ERROR] ❌ ${msg}`);
  } else if (type === 'warning') {
    console.warn(`[${timestamp}] [Sync Cron] [WARNING] ⚠️ ${msg}`);
  } else if (type === 'success') {
    console.log(`[${timestamp}] [Sync Cron] [SUCCESS] ✅ ${msg}`);
  } else {
    console.log(`[${timestamp}] [Sync Cron] [INFO] ${msg}`);
  }
}

export async function runSync() {
  console.log(''); // Blank line spacing
  logSync('==================================================');
  logSync('Starting synchronization cycle...');
  
  // Ordered sequence of tables to sync (dependencies first)
  const tables = ['jobs_selected', 'product', 'blog', 'services'];
  const listingClient = await pool.connect();
  let bitbashClient = null;
  let bitbashPool = null;

  try {
    // Separate connection pool to the Module 1 bitbash database (instantiated dynamically from env)
    bitbashPool = new Pool({
      host: process.env.BITBASH_DB_HOST || process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.BITBASH_DB_PORT || process.env.DB_PORT || '5432'),
      database: process.env.BITBASH_DB_NAME || 'bitbash',
      user: process.env.BITBASH_DB_USER || process.env.DB_USER || 'postgres',
      password: process.env.BITBASH_DB_PASSWORD || process.env.DB_PASSWORD || 'haris123',
      connectionTimeoutMillis: 5000 // fail fast if can't connect in 5s
    });

    // Connect to the Module 1 database
    bitbashClient = await bitbashPool.connect();
    
    for (const table of tables) {
      logSync(`Syncing table: ${table}`);
      let rowsCount = 0;
      
      try {
        // 1. Read last_synced_at watermark (cast to text to preserve microsecond precision)
        const watermarkRes = await listingClient.query(
          'SELECT last_synced_at::text FROM sync_watermarks WHERE table_name = $1',
          [table]
        );
        
        let lastSyncedAtStr = '1970-01-01 00:00:00.000000';
        if (watermarkRes.rows.length > 0) {
          lastSyncedAtStr = watermarkRes.rows[0].last_synced_at;
        }

        // 2. Fetch new rows from Module 1 (bitbash) DB (selecting created_at as text to keep microseconds)
        const newRowsRes = await bitbashClient.query(
          `SELECT *, created_at::text as raw_created_at FROM ${table} WHERE created_at > $1::timestamp ORDER BY created_at ASC`,
          [lastSyncedAtStr]
        );

        rowsCount = newRowsRes.rows.length;
        logSync(`Found ${rowsCount} new rows for table ${table}`);

        if (rowsCount > 0) {
          // Start transaction on the listing website DB connection
          await listingClient.query('BEGIN');

          for (const row of newRowsRes.rows) {
            if (table === 'jobs_selected') {
              await listingClient.query(`
                INSERT INTO jobs_selected (id, campaign_id, job_title, job_description, budget, viability, niche, platform, tool, created_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                ON CONFLICT (id) DO UPDATE SET
                  campaign_id = EXCLUDED.campaign_id,
                  job_title = EXCLUDED.job_title,
                  job_description = EXCLUDED.job_description,
                  budget = EXCLUDED.budget,
                  viability = EXCLUDED.viability,
                  niche = EXCLUDED.niche,
                  platform = EXCLUDED.platform,
                  tool = EXCLUDED.tool,
                  created_at = EXCLUDED.created_at
              `, [
                row.id, row.campaign_id, row.job_title, row.job_description,
                row.budget, row.viability, row.niche, row.platform, row.tool,
                row.created_at
              ]);
            } else if (table === 'product') {
              await listingClient.query(`
                INSERT INTO product (id, job_id, content, created_at)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (id) DO UPDATE SET
                  job_id = EXCLUDED.job_id,
                  content = EXCLUDED.content,
                  created_at = EXCLUDED.created_at
              `, [row.id, row.job_id, row.content, row.created_at]);
            } else if (table === 'blog') {
              await listingClient.query(`
                INSERT INTO blog (id, job_id, content, created_at)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (id) DO UPDATE SET
                  job_id = EXCLUDED.job_id,
                  content = EXCLUDED.content,
                  created_at = EXCLUDED.created_at
              `, [row.id, row.job_id, row.content, row.created_at]);
            } else if (table === 'services') {
              await listingClient.query(`
                INSERT INTO services (id, job_id, content, created_at)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (id) DO UPDATE SET
                  job_id = EXCLUDED.job_id,
                  content = EXCLUDED.content,
                  created_at = EXCLUDED.created_at
              `, [row.id, row.job_id, row.content, row.created_at]);
            }
          }

          // 3. Update last_synced_at watermark to the max created_at of the synced rows (using microsecond-precise string)
          const maxCreatedAtStr = newRowsRes.rows[newRowsRes.rows.length - 1].raw_created_at;
          await listingClient.query(`
            INSERT INTO sync_watermarks (table_name, last_synced_at)
            VALUES ($1, $2::timestamp)
            ON CONFLICT (table_name) DO UPDATE SET
              last_synced_at = EXCLUDED.last_synced_at
          `, [table, maxCreatedAtStr]);

          // Commit transaction
          await listingClient.query('COMMIT');
          logSync(`Successfully synchronized ${rowsCount} rows for table ${table}`, 'success');
        }

        // 4. Data Inconsistency Audit Check (Only for product, blog, and services tables)
        let warningMsg = null;
        if (['product', 'blog', 'services'].includes(table)) {
          const missingRes = await listingClient.query(`
            SELECT j.id, j.job_title 
            FROM jobs_selected j
            LEFT JOIN ${table} t ON j.id = t.job_id
            WHERE t.id IS NULL
          `);
          
          if (missingRes.rows.length > 0) {
            const missingJobsInfo = missingRes.rows
              .map(r => `"${r.job_title}" (ID: ${r.id})`)
              .join(', ');
            warningMsg = `Warning: Missing ${table} content for job(s): ${missingJobsInfo}`;
            logSync(warningMsg, 'warning');
          }
        }

        // 5. Log clean or warning-noted run to sync_audit_log
        await listingClient.query(`
          INSERT INTO sync_audit_log (table_name, rows_synced, error)
          VALUES ($1, $2, $3)
        `, [table, rowsCount, warningMsg]);

      } catch (err) {
        logSync(`Table ${table} sync failed: ${err.message}`, 'error');
        // Rollback transaction if active
        try {
          await listingClient.query('ROLLBACK');
        } catch (_) {}

        // Log failure to sync_audit_log
        await listingClient.query(`
          INSERT INTO sync_audit_log (table_name, rows_synced, error)
          VALUES ($1, 0, $2)
        `, [table, `Sync failed: ${err.message}`]);
      }
    }
  } catch (connectionErr) {
    logSync(`Failed to connect to Module 1 database: ${connectionErr.message}`, 'error');
    // If we fail to connect to the Module 1 DB, log connection error for all tables
    for (const table of tables) {
      try {
        await listingClient.query(`
          INSERT INTO sync_audit_log (table_name, rows_synced, error)
          VALUES ($1, 0, $2)
        `, [table, `Connection failed: ${connectionErr.message}`]);
      } catch (e) {
        console.error('[Sync Audit Logger Failure]', e);
      }
    }
  } finally {
    listingClient.release();
    if (bitbashClient) {
      bitbashClient.release();
    }
    if (bitbashPool) {
      try {
        await bitbashPool.end();
      } catch (poolEndErr) {
        console.error('[Sync Cron Pool End Error]', poolEndErr);
      }
    }
  }
  
  logSync('Synchronization cycle complete.');
  logSync('==================================================');
  console.log(''); // Blank line spacing
}

