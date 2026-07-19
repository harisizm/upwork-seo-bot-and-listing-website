import pg from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { nanoid } from 'nanoid';

const { Pool } = pg;

// ==================== Helpers ====================

/**
 * Convert a camelCase string to snake_case
 */
function camelToSnake(str) {
  return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
}

/**
 * Convert a snake_case string to camelCase
 */
function snakeToCamel(str) {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Convert a PostgreSQL row (snake_case keys) to a JS object (camelCase keys).
 * Handles nested JSONB columns that are already parsed by pg driver.
 */
function toCamelCase(row) {
  if (!row) return null;
  const result = {};
  for (const key of Object.keys(row)) {
    result[snakeToCamel(key)] = row[key];
  }
  return result;
}

/**
 * Build a dynamic UPDATE query from a JS updates object.
 * Converts camelCase keys to snake_case column names.
 * Returns { text, values } for pg parameterized query.
 */
function buildUpdateQuery(table, id, updates, idColumn = 'id') {
  const entries = Object.entries(updates);
  const setClauses = [];
  const values = [];
  let paramIndex = 1;

  for (const [key, value] of entries) {
    const column = camelToSnake(key);
    // Store objects/arrays as JSONB
    if (typeof value === 'object' && value !== null && !(value instanceof Date)) {
      setClauses.push(`${column} = $${paramIndex}::jsonb`);
      values.push(JSON.stringify(value));
    } else {
      setClauses.push(`${column} = $${paramIndex}`);
      values.push(value);
    }
    paramIndex++;
  }

  values.push(id);
  const text = `UPDATE ${table} SET ${setClauses.join(', ')} WHERE ${idColumn} = $${paramIndex} RETURNING *`;
  return { text, values };
}

// ==================== Storage Class ====================

class Storage {
  constructor() {
    this.pool = null;
    this.connected = false;
  }

  async connect() {
    if (this.connected) {
      return;
    }

    try {
      this.pool = new Pool({
        host: 'localhost',
        port: 5432,
        database: 'bitbash',
        user: 'postgres',
        password: 'haris123',
        max: 20,                      // max pool size
        idleTimeoutMillis: 30000,     // close idle clients after 30s
        connectionTimeoutMillis: 5000 // fail if can't connect in 5s
      });

      // Verify connection
      const client = await this.pool.connect();
      client.release();

      // Create all tables
      await this._createTables();

      this.connected = true;
      console.log('✅ Connected to PostgreSQL successfully');
    } catch (error) {
      console.error('❌ Failed to connect to PostgreSQL:', error.message);
      throw error;
    }
  }

  async _createTables() {
    const createTableStatements = `
      -- 1. campaigns (general keyword/apify/va campaigns)
      CREATE TABLE IF NOT EXISTS campaigns (
        id VARCHAR(255) PRIMARY KEY,
        name TEXT NOT NULL,
        category VARCHAR(50) DEFAULT 'keywords',
        account_group_id VARCHAR(255),
        gpt_account_id VARCHAR(255),
        keywords TEXT DEFAULT '',
        questions TEXT DEFAULT '',
        apify_urls TEXT DEFAULT '',
        va_repo_type VARCHAR(50),
        va_platform VARCHAR(50) DEFAULT 'bitbash',
        va_single_repo_descriptions TEXT DEFAULT '',
        va_multiple_repo_descriptions TEXT DEFAULT '',
        time_coefficient VARCHAR(50) DEFAULT 'balanced',
        delay_between_repos INTEGER DEFAULT 900000,
        repos_per_hour INTEGER DEFAULT 4,
        status VARCHAR(50) DEFAULT 'Idle',
        progress JSONB DEFAULT '{"processed": 0, "total": 0}',
        results JSONB DEFAULT '[]',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      -- 2. stars_campaigns
      CREATE TABLE IF NOT EXISTS stars_campaigns (
        id VARCHAR(255) PRIMARY KEY,
        name TEXT NOT NULL,
        keyword TEXT,
        target_url TEXT,
        folder_id TEXT,
        folder_name TEXT DEFAULT 'Unknown',
        status VARCHAR(50) DEFAULT 'Idle',
        started_at TIMESTAMP,
        completed_at TIMESTAMP,
        stopped_at TIMESTAMP,
        progress INTEGER DEFAULT 0,
        current_profile INTEGER DEFAULT 0,
        total_profiles INTEGER DEFAULT 0,
        stats JSONB DEFAULT '{"successful": 0, "skipped": 0, "failed": 0}',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      -- 3. indexer_campaigns
      CREATE TABLE IF NOT EXISTS indexer_campaigns (
        id VARCHAR(255) PRIMARY KEY,
        name TEXT NOT NULL,
        items JSONB DEFAULT '[]',
        status VARCHAR(50) DEFAULT 'Idle',
        results JSONB DEFAULT '[]',
        progress JSONB DEFAULT '{"processed": 0, "total": 0}',
        error TEXT,
        started_at TIMESTAMP,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      -- 4. view_campaigns
      CREATE TABLE IF NOT EXISTS view_campaigns (
        id VARCHAR(255) PRIMARY KEY,
        name TEXT NOT NULL,
        search_type VARCHAR(50),
        search_query TEXT,
        repo_url TEXT,
        num_views INTEGER DEFAULT 1,
        status VARCHAR(50) DEFAULT 'Idle',
        progress JSONB DEFAULT '{"completed": 0, "total": 1}',
        results JSONB DEFAULT '[]',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      -- 5. upwork_campaigns (stores both 'upwork' and 'scrape-jobs' categories)
      CREATE TABLE IF NOT EXISTS upwork_campaigns (
        id VARCHAR(255) PRIMARY KEY,
        name TEXT NOT NULL,
        category VARCHAR(50) DEFAULT 'upwork',
        upwork_search_input TEXT,
        scrape_job_urls JSONB,
        scrape_job_niche TEXT,
        account_group_id VARCHAR(255),
        gpt_account_id VARCHAR(255),
        time_coefficient VARCHAR(50) DEFAULT 'balanced',
        delay_between_repos INTEGER DEFAULT 900000,
        repos_per_hour INTEGER DEFAULT 4,
        status VARCHAR(50) DEFAULT 'Idle',
        progress JSONB DEFAULT '{"processed": 0, "total": 0, "viable": 0, "nonViable": 0}',
        results JSONB DEFAULT '[]',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      -- 6. logs
      CREATE TABLE IF NOT EXISTS logs (
        id VARCHAR(255) PRIMARY KEY,
        campaign_id VARCHAR(255) NOT NULL,
        level VARCHAR(20),
        message TEXT,
        timestamp BIGINT,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_logs_campaign_timestamp ON logs(campaign_id, timestamp DESC);

      -- 7. gpt_accounts
      CREATE TABLE IF NOT EXISTS gpt_accounts (
        id VARCHAR(255) PRIMARY KEY,
        name TEXT NOT NULL,
        cookies JSONB,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      -- 8. processed_jobs (duplicate detection)
      CREATE TABLE IF NOT EXISTS processed_jobs (
        id VARCHAR(255) PRIMARY KEY,
        title TEXT,
        normalized_title TEXT,
        description TEXT,
        campaign_id VARCHAR(255),
        niche TEXT,
        repo_url TEXT,
        upwork_job_url TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_processed_jobs_normalized ON processed_jobs(normalized_title);
      CREATE INDEX IF NOT EXISTS idx_processed_jobs_campaign ON processed_jobs(campaign_id);
      CREATE INDEX IF NOT EXISTS idx_processed_jobs_created ON processed_jobs(created_at DESC);

      -- 9. data_to_export
      CREATE TABLE IF NOT EXISTS data_to_export (
        id VARCHAR(255) PRIMARY KEY,
        campaign_id VARCHAR(255),
        title TEXT,
        description TEXT,
        topics JSONB DEFAULT '[]',
        readme TEXT,
        category VARCHAR(50),
        platform_domain TEXT DEFAULT 'None',
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_data_export_campaign ON data_to_export(campaign_id);
      CREATE INDEX IF NOT EXISTS idx_data_export_created ON data_to_export(created_at DESC);

      -- ==================== TASK 7 TABLES ====================

      -- 10. jobs_selected — Jobs that passed the viability check
      CREATE TABLE IF NOT EXISTS jobs_selected (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        campaign_id VARCHAR(255),
        job_title TEXT,
        job_description TEXT,
        budget TEXT,
        viability VARCHAR(10),
        niche TEXT,
        platform TEXT,
        tool TEXT,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- 11. product — Auto-generated product pages
      CREATE TABLE IF NOT EXISTS product (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        job_id UUID REFERENCES jobs_selected(id),
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- 12. blog — Auto-generated blog posts
      CREATE TABLE IF NOT EXISTS blog (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        job_id UUID REFERENCES jobs_selected(id),
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- 13. services — Auto-generated service pages
      CREATE TABLE IF NOT EXISTS services (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        job_id UUID REFERENCES jobs_selected(id),
        content TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `;

    await this.pool.query(createTableStatements);

    // Add is_read column if it does not exist
    await this.pool.query('ALTER TABLE jobs_selected ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE');
  }

  async ensureConnected() {
    if (!this.connected) {
      await this.connect();
    }
  }

  // ==================== Campaign Operations ====================
  async getCampaigns() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM campaigns');
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching campaigns:', error);
      throw error;
    }
  }

  async getCampaign(id) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM campaigns WHERE id = $1', [id]);

      if (rows.length === 0) {
        return null;
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error fetching campaign:', error);
      throw error;
    }
  }

  async createCampaign(campaignData) {
    await this.ensureConnected();

    try {
      // Calculate total items based on category
      let totalItems = 0;
      if (campaignData.category === 'apify') {
        totalItems = campaignData.apifyUrls?.split('\n').filter(l => l.trim()).length || 0;
      } else if (campaignData.category === 'va') {
        if (campaignData.vaRepoType === 'single') {
          totalItems = 1;
        } else {
          totalItems = campaignData.vaMultipleRepoDescriptions?.split('\n').filter(l => l.trim()).length || 0;
        }
      } else {
        totalItems = campaignData.keywords?.split('\n').filter(l => l.trim()).length || 0;
      }

      const id = uuidv4();
      const now = new Date().toISOString();
      const progress = JSON.stringify({ processed: 0, total: totalItems });
      const results = JSON.stringify([]);

      const { rows } = await this.pool.query(
        `INSERT INTO campaigns (
          id, name, category, account_group_id, gpt_account_id,
          keywords, questions, apify_urls,
          va_repo_type, va_platform, va_single_repo_descriptions, va_multiple_repo_descriptions,
          time_coefficient, delay_between_repos, repos_per_hour,
          status, progress, results, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18::jsonb,$19,$20)
        RETURNING *`,
        [
          id, campaignData.name, campaignData.category || 'keywords',
          campaignData.accountGroupId, campaignData.gptAccountId,
          campaignData.keywords || '', campaignData.questions || '', campaignData.apifyUrls || '',
          campaignData.vaRepoType, campaignData.vaPlatform || 'bitbash',
          campaignData.vaSingleRepoDescriptions || '', campaignData.vaMultipleRepoDescriptions || '',
          campaignData.timeCoefficient || 'balanced', campaignData.delayBetweenRepos || 900000,
          campaignData.reposPerHour || 4,
          'Idle', progress, results, now, now
        ]
      );

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error creating campaign:', error);
      throw error;
    }
  }

  async updateCampaign(id, updates) {
    await this.ensureConnected();

    try {
      updates.updatedAt = new Date().toISOString();
      const { text, values } = buildUpdateQuery('campaigns', id, updates);
      const { rows } = await this.pool.query(text, values);

      if (rows.length === 0) {
        throw new Error(`Campaign ${id} not found`);
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error updating campaign:', error);
      throw error;
    }
  }

  async deleteCampaign(id) {
    await this.ensureConnected();

    try {
      // Delete associated logs first
      await this.pool.query('DELETE FROM logs WHERE campaign_id = $1', [id]);

      const { rowCount } = await this.pool.query('DELETE FROM campaigns WHERE id = $1', [id]);

      if (rowCount === 0) {
        throw new Error(`Campaign ${id} not found`);
      }

      return true;
    } catch (error) {
      console.error('❌ Error deleting campaign:', error);
      throw error;
    }
  }

  // ==================== Stars Campaign Operations ====================
  async getStarsCampaigns() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM stars_campaigns');
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching stars campaigns:', error);
      throw error;
    }
  }

  async getStarsCampaign(id) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM stars_campaigns WHERE id = $1', [id]);

      if (rows.length === 0) {
        return null;
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error fetching stars campaign:', error);
      throw error;
    }
  }

  async createStarsCampaign(campaignData) {
    await this.ensureConnected();

    try {
      const id = uuidv4();
      const now = new Date().toISOString();
      const stats = JSON.stringify({ successful: 0, skipped: 0, failed: 0 });

      const { rows } = await this.pool.query(
        `INSERT INTO stars_campaigns (
          id, name, keyword, target_url, folder_id, folder_name,
          status, started_at, completed_at, stopped_at,
          progress, current_profile, total_profiles, stats,
          created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15,$16)
        RETURNING *`,
        [
          id, campaignData.name, campaignData.keyword,
          campaignData.targetUrl, campaignData.folderId,
          campaignData.folderName || 'Unknown',
          'Idle', null, null, null,
          0, 0, 0, stats,
          now, now
        ]
      );

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error creating stars campaign:', error);
      throw error;
    }
  }

  async updateStarsCampaign(id, updates) {
    await this.ensureConnected();

    try {
      updates.updatedAt = new Date().toISOString();
      const { text, values } = buildUpdateQuery('stars_campaigns', id, updates);
      const { rows } = await this.pool.query(text, values);

      if (rows.length === 0) {
        throw new Error(`Stars campaign ${id} not found`);
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error updating stars campaign:', error);
      throw error;
    }
  }

  async deleteStarsCampaign(id) {
    await this.ensureConnected();

    try {
      await this.pool.query('DELETE FROM logs WHERE campaign_id = $1', [id]);
      const { rowCount } = await this.pool.query('DELETE FROM stars_campaigns WHERE id = $1', [id]);

      if (rowCount === 0) {
        throw new Error(`Stars campaign ${id} not found`);
      }

      return true;
    } catch (error) {
      console.error('❌ Error deleting stars campaign:', error);
      throw error;
    }
  }

  // ==================== Indexer Campaign Operations ====================
  async getIndexerCampaigns() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM indexer_campaigns ORDER BY created_at DESC');
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching indexer campaigns:', error);
      throw error;
    }
  }

  async getIndexerCampaign(id) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM indexer_campaigns WHERE id = $1', [id]);

      if (rows.length === 0) {
        console.warn('⚠️ Indexer campaign not found:', id);
        return null;
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error fetching indexer campaign:', error);
      throw error;
    }
  }

  async createIndexerCampaign(campaignData) {
    await this.ensureConnected();

    try {
      const id = nanoid();
      const now = new Date().toISOString();
      const items = campaignData.items || [];
      const progress = JSON.stringify({ processed: 0, total: items.length || 1 });

      // Spread campaignData but exclude fields we handle explicitly
      const { items: _items, status: _s, results: _r, progress: _p, error: _e, ...extraData } = campaignData;

      const { rows } = await this.pool.query(
        `INSERT INTO indexer_campaigns (
          id, name, items, status, results, progress, error,
          started_at, completed_at, created_at, updated_at
        ) VALUES ($1,$2,$3::jsonb,$4,$5::jsonb,$6::jsonb,$7,$8,$9,$10,$11)
        RETURNING *`,
        [
          id, campaignData.name, JSON.stringify(items),
          'Idle', JSON.stringify([]), progress, null,
          null, null, now, now
        ]
      );

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error creating indexer campaign:', error);
      throw error;
    }
  }

  async updateIndexerCampaign(id, updates) {
    await this.ensureConnected();

    try {
      updates.updatedAt = new Date().toISOString();
      const { text, values } = buildUpdateQuery('indexer_campaigns', id, updates);
      const { rows } = await this.pool.query(text, values);

      if (rows.length === 0) {
        throw new Error('Indexer campaign not found');
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error updating indexer campaign:', error);
      throw error;
    }
  }

  async deleteIndexerCampaign(id) {
    await this.ensureConnected();

    try {
      await this.pool.query('DELETE FROM logs WHERE campaign_id = $1', [id]);
      await this.pool.query('DELETE FROM indexer_campaigns WHERE id = $1', [id]);
      return { ok: true };
    } catch (error) {
      console.error('❌ Error deleting indexer campaign:', error);
      throw error;
    }
  }

  // ==================== Logs Operations ====================
  async appendLog(campaignId, logEntry) {
    await this.ensureConnected();

    try {
      const id = uuidv4();
      const now = new Date().toISOString();
      const timestamp = logEntry.timestamp || Date.now();

      await this.pool.query(
        `INSERT INTO logs (id, campaign_id, level, message, timestamp, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, campaignId, logEntry.level, logEntry.message, timestamp, now]
      );

      return { id, campaignId, level: logEntry.level, message: logEntry.message, timestamp, createdAt: now };
    } catch (error) {
      console.error('❌ Error appending log:', error);
      // Don't throw here - logging shouldn't break the campaign
    }
  }

  async getLogs(campaignId, since = 0) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        'SELECT * FROM logs WHERE campaign_id = $1 AND timestamp > $2 ORDER BY timestamp ASC',
        [campaignId, since]
      );

      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching logs:', error);
      throw error;
    }
  }

  async clearLogs(campaignId) {
    await this.ensureConnected();

    try {
      await this.pool.query('DELETE FROM logs WHERE campaign_id = $1', [campaignId]);
      return true;
    } catch (error) {
      console.error('❌ Error clearing logs:', error);
      throw error;
    }
  }

  // ==================== GPT Accounts Operations ====================
  async getGPTAccounts() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM gpt_accounts ORDER BY created_at DESC');
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error getting GPT accounts:', error);
      throw error;
    }
  }

  async getGPTAccount(id) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM gpt_accounts WHERE id = $1', [id]);

      if (rows.length === 0) {
        console.warn(`⚠️ GPT account not found with ID: ${id}`);
        // Self-healing fallback: If there are any other accounts, use the first one
        const allAccounts = await this.getGPTAccounts();
        if (allAccounts.length > 0) {
          const fallback = allAccounts[0];
          console.warn(`🔄 Falling back to GPT account: "${fallback.name}" (ID: ${fallback.id}) to prevent campaign execution failure.`);
          // Automatically update the campaigns table references to heal the database
          await this.pool.query('UPDATE campaigns SET gpt_account_id = $1 WHERE gpt_account_id = $2', [fallback.id, id]);
          await this.pool.query('UPDATE upwork_campaigns SET gpt_account_id = $1 WHERE gpt_account_id = $2', [fallback.id, id]);
          console.log(`🩹 Automatically healed campaign database references to ID: ${fallback.id}`);
          
          const { rows: fallbackRows } = await this.pool.query('SELECT * FROM gpt_accounts WHERE id = $1', [fallback.id]);
          if (fallbackRows.length > 0) {
            return toCamelCase(fallbackRows[0]);
          }
        }
        return null;
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error getting GPT account:', error);
      throw error;
    }
  }

  async createGPTAccount(data) {
    await this.ensureConnected();

    try {
      // Check if an account with the same name already exists
      const { rows: existing } = await this.pool.query(
        'SELECT id FROM gpt_accounts WHERE LOWER(name) = LOWER($1)',
        [data.name]
      );

      if (existing.length > 0) {
        const id = existing[0].id;
        const now = new Date().toISOString();
        console.log(`🔄 GPT account "${data.name}" already exists. Updating its cookies (ID: ${id})...`);
        const { rows } = await this.pool.query(
          `UPDATE gpt_accounts 
           SET cookies = $1::jsonb, updated_at = $2 
           WHERE id = $3 RETURNING *`,
          [JSON.stringify(data.cookies), now, id]
        );
        return toCamelCase(rows[0]);
      }

      const id = nanoid();
      const now = new Date().toISOString();

      const { rows } = await this.pool.query(
        `INSERT INTO gpt_accounts (id, name, cookies, created_at, updated_at)
         VALUES ($1, $2, $3::jsonb, $4, $5) RETURNING *`,
        [id, data.name, JSON.stringify(data.cookies), now, now]
      );

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error creating GPT account:', error);
      throw error;
    }
  }

  async updateGPTAccount(id, updates) {
    await this.ensureConnected();

    try {
      updates.updatedAt = new Date().toISOString();
      const { text, values } = buildUpdateQuery('gpt_accounts', id, updates);
      const { rows } = await this.pool.query(text, values);

      if (rows.length === 0) {
        throw new Error('GPT account not found');
      }

      return true;
    } catch (error) {
      console.error('❌ Error updating GPT account:', error);
      throw error;
    }
  }

  async deleteGPTAccount(id) {
    await this.ensureConnected();

    try {
      // Clean up campaign references to set them to NULL
      await this.pool.query('UPDATE campaigns SET gpt_account_id = NULL WHERE gpt_account_id = $1', [id]);
      await this.pool.query('UPDATE upwork_campaigns SET gpt_account_id = NULL WHERE gpt_account_id = $1', [id]);

      const { rowCount } = await this.pool.query('DELETE FROM gpt_accounts WHERE id = $1', [id]);

      if (rowCount === 0) {
        throw new Error('GPT account not found');
      }

      return true;
    } catch (error) {
      console.error('❌ Error deleting GPT account:', error);
      throw error;
    }
  }

  // ==================== View Campaign Operations ====================
  async getViewCampaigns() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM view_campaigns');
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching view campaigns:', error);
      throw error;
    }
  }

  async getViewCampaign(id) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM view_campaigns WHERE id = $1', [id]);

      if (rows.length === 0) {
        throw new Error('View campaign not found');
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error fetching view campaign:', error);
      throw error;
    }
  }

  async createViewCampaign(campaignData) {
    await this.ensureConnected();

    try {
      const id = uuidv4();
      const now = new Date().toISOString();
      const numViews = campaignData.numViews || 1;
      const progress = JSON.stringify({ completed: 0, total: numViews });

      const { rows } = await this.pool.query(
        `INSERT INTO view_campaigns (
          id, name, search_type, search_query, repo_url, num_views,
          status, progress, results, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11)
        RETURNING *`,
        [
          id, campaignData.name, campaignData.searchType,
          campaignData.searchQuery, campaignData.repoUrl, numViews,
          'Idle', progress, JSON.stringify([]), now, now
        ]
      );

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error creating view campaign:', error);
      throw error;
    }
  }

  async updateViewCampaign(id, updates) {
    await this.ensureConnected();

    try {
      updates.updatedAt = new Date().toISOString();
      const { text, values } = buildUpdateQuery('view_campaigns', id, updates);
      const { rows } = await this.pool.query(text, values);

      if (rows.length === 0) {
        throw new Error('View campaign not found');
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error updating view campaign:', error);
      throw error;
    }
  }

  async deleteViewCampaign(id) {
    await this.ensureConnected();

    try {
      await this.pool.query('DELETE FROM logs WHERE campaign_id = $1', [id]);
      const { rowCount } = await this.pool.query('DELETE FROM view_campaigns WHERE id = $1', [id]);

      if (rowCount === 0) {
        throw new Error('View campaign not found');
      }
    } catch (error) {
      console.error('❌ Error deleting view campaign:', error);
      throw error;
    }
  }

  // ==================== Upwork Campaign Operations ====================
  async getUpworkCampaigns() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query("SELECT * FROM upwork_campaigns WHERE category = 'upwork' OR category IS NULL");
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching Upwork campaigns:', error);
      throw error;
    }
  }

  async getUpworkCampaign(id) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query('SELECT * FROM upwork_campaigns WHERE id = $1', [id]);

      if (rows.length === 0) {
        throw new Error('Upwork campaign not found');
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error fetching Upwork campaign:', error);
      throw error;
    }
  }

  async createUpworkCampaign(campaignData) {
    await this.ensureConnected();

    try {
      const id = nanoid();
      const now = new Date().toISOString();
      const progress = JSON.stringify({ processed: 0, total: 0, viable: 0, nonViable: 0 });

      const { rows } = await this.pool.query(
        `INSERT INTO upwork_campaigns (
          id, name, category, upwork_search_input,
          account_group_id, gpt_account_id,
          time_coefficient, delay_between_repos, repos_per_hour,
          status, progress, results, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13,$14)
        RETURNING *`,
        [
          id, campaignData.name, 'upwork', campaignData.upworkSearchInput,
          campaignData.accountGroupId, campaignData.gptAccountId,
          campaignData.timeCoefficient || 'balanced', campaignData.delayBetweenRepos || 900000,
          campaignData.reposPerHour || 4,
          'Idle', progress, JSON.stringify([]), now, now
        ]
      );

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error creating Upwork campaign:', error);
      throw error;
    }
  }

  async updateUpworkCampaign(id, updates) {
    await this.ensureConnected();

    try {
      updates.updatedAt = new Date().toISOString();
      const { text, values } = buildUpdateQuery('upwork_campaigns', id, updates);
      const { rows } = await this.pool.query(text, values);

      if (rows.length === 0) {
        throw new Error('Upwork campaign not found');
      }
    } catch (error) {
      console.error('❌ Error updating Upwork campaign:', error);
      throw error;
    }
  }

  async deleteUpworkCampaign(id) {
    await this.ensureConnected();

    try {
      await this.pool.query('DELETE FROM logs WHERE campaign_id = $1', [id]);
      const { rowCount } = await this.pool.query('DELETE FROM upwork_campaigns WHERE id = $1', [id]);

      if (rowCount === 0) {
        throw new Error('Upwork campaign not found');
      }
    } catch (error) {
      console.error('❌ Error deleting Upwork campaign:', error);
      throw error;
    }
  }

  // ==================== Scrape Jobs Campaign Operations ====================
  async getScrapeJobsCampaigns() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query("SELECT * FROM upwork_campaigns WHERE category = 'scrape-jobs'");
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching scrape-jobs campaigns:', error);
      throw error;
    }
  }

  async getScrapeJobsCampaign(id) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        "SELECT * FROM upwork_campaigns WHERE id = $1 AND category = 'scrape-jobs'", [id]
      );

      if (rows.length === 0) {
        throw new Error('Scrape-jobs campaign not found');
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error fetching scrape-jobs campaign:', error);
      throw error;
    }
  }

  async createScrapeJobsCampaign(campaignData) {
    await this.ensureConnected();

    try {
      console.log('✨ Creating new scrape-jobs campaign:', campaignData.name);

      // Parse job entries (separated by ---)
      const jobEntries = campaignData.scrapeJobUrls
        .split('---')
        .map(job => job.trim())
        .filter(job => job.length > 0);

      const id = nanoid();
      const now = new Date().toISOString();
      const progress = JSON.stringify({
        processed: 0,
        total: jobEntries.length,
        viable: 0,
        nonViable: 0,
        duplicates: 0
      });

      const { rows } = await this.pool.query(
        `INSERT INTO upwork_campaigns (
          id, name, category, scrape_job_urls, scrape_job_niche,
          account_group_id, gpt_account_id,
          time_coefficient, delay_between_repos, repos_per_hour,
          status, progress, results, created_at, updated_at
        ) VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15)
        RETURNING *`,
        [
          id, campaignData.name, 'scrape-jobs',
          JSON.stringify(jobEntries), campaignData.scrapeJobNiche,
          campaignData.accountGroupId, campaignData.gptAccountId,
          campaignData.timeCoefficient || 'balanced', campaignData.delayBetweenRepos || 900000,
          campaignData.reposPerHour || 4,
          'Idle', progress, JSON.stringify([]), now, now
        ]
      );

      const result = toCamelCase(rows[0]);
      console.log('✅ Scrape-jobs campaign created:', result.id);
      console.log('   Total manual jobs:', jobEntries.length);
      console.log('   Selected niche:', result.scrapeJobNiche);
      return result;
    } catch (error) {
      console.error('❌ Error creating scrape-jobs campaign:', error);
      throw error;
    }
  }

  async updateScrapeJobsCampaign(id, updates) {
    await this.ensureConnected();

    try {
      updates.updatedAt = new Date().toISOString();
      const { text, values } = buildUpdateQuery('upwork_campaigns', id, updates);
      const { rows } = await this.pool.query(text, values);

      if (rows.length === 0) {
        throw new Error('Scrape-jobs campaign not found');
      }
    } catch (error) {
      console.error('❌ Error updating scrape-jobs campaign:', error);
      throw error;
    }
  }

  async deleteScrapeJobsCampaign(id) {
    await this.ensureConnected();

    try {
      await this.pool.query('DELETE FROM logs WHERE campaign_id = $1', [id]);
      const { rowCount } = await this.pool.query(
        "DELETE FROM upwork_campaigns WHERE id = $1 AND category = 'scrape-jobs'", [id]
      );

      if (rowCount === 0) {
        throw new Error('Scrape-jobs campaign not found');
      }
    } catch (error) {
      console.error('❌ Error deleting scrape-jobs campaign:', error);
      throw error;
    }
  }

  // ==================== Processed Jobs Operations (Duplicate Detection) ====================

  /**
   * Normalize a job title for comparison
   */
  normalizeJobTitle(title) {
    if (!title) return '';

    return title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Calculate similarity ratio between two strings using Levenshtein distance
   */
  calculateSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;

    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1;

    const editDistance = this.levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  /**
   * Calculate Levenshtein distance between two strings
   */
  levenshteinDistance(str1, str2) {
    const matrix = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * Check if a job is a duplicate based on title and description similarity
   */
  async checkJobDuplicate(title, description, similarityThreshold = 0.85) {
    await this.ensureConnected();

    try {
      const normalizedTitle = this.normalizeJobTitle(title);

      if (!normalizedTitle) {
        return null;
      }

      // First, try exact match on normalized title (fastest)
      const { rows: exactRows } = await this.pool.query(
        'SELECT * FROM processed_jobs WHERE normalized_title = $1 LIMIT 1',
        [normalizedTitle]
      );

      if (exactRows.length > 0) {
        return toCamelCase(exactRows[0]);
      }

      // If no exact match, check for similar titles
      const { rows: allJobs } = await this.pool.query(
        'SELECT * FROM processed_jobs ORDER BY created_at DESC LIMIT 1000'
      );

      for (const row of allJobs) {
        const job = toCamelCase(row);
        const titleSimilarity = this.calculateSimilarity(
          normalizedTitle,
          job.normalizedTitle
        );

        if (titleSimilarity >= similarityThreshold) {
          return job;
        }

        if (description && job.description) {
          const normalizedDesc1 = this.normalizeJobTitle(description.substring(0, 200));
          const normalizedDesc2 = this.normalizeJobTitle(job.description.substring(0, 200));
          const descSimilarity = this.calculateSimilarity(normalizedDesc1, normalizedDesc2);

          if (titleSimilarity >= 0.7 && descSimilarity >= 0.8) {
            return job;
          }
        }
      }

      return null;
    } catch (error) {
      console.error('❌ Error checking job duplicate:', error);
      return null;
    }
  }

  /**
   * Store a processed job to prevent future duplicates
   */
  async storeProcessedJob(jobData) {
    await this.ensureConnected();

    try {
      const normalizedTitle = this.normalizeJobTitle(jobData.title);
      const id = jobData.id || jobData.ciphertext;
      const now = new Date().toISOString();

      const { rows } = await this.pool.query(
        `INSERT INTO processed_jobs (id, title, normalized_title, description, campaign_id, niche, repo_url, upwork_job_url, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING
         RETURNING *`,
        [id, jobData.title, normalizedTitle, jobData.description, jobData.campaignId, jobData.niche, jobData.repoUrl, jobData.upworkJobUrl, now]
      );

      if (rows.length === 0) {
        // ON CONFLICT DO NOTHING — job already stored
        return null;
      }

      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error storing processed job:', error);
      throw error;
    }
  }

  /**
   * Get all processed jobs for a campaign
   */
  async getProcessedJobsForCampaign(campaignId) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        'SELECT * FROM processed_jobs WHERE campaign_id = $1 ORDER BY created_at DESC',
        [campaignId]
      );

      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching processed jobs:', error);
      return [];
    }
  }

  /**
   * Get processed jobs statistics
   */
  async getProcessedJobsStats() {
    await this.ensureConnected();

    try {
      const { rows: totalRows } = await this.pool.query('SELECT COUNT(*) AS count FROM processed_jobs');
      const total = parseInt(totalRows[0].count, 10);

      const { rows: nicheRows } = await this.pool.query(
        'SELECT niche, COUNT(*) AS count FROM processed_jobs GROUP BY niche ORDER BY count DESC'
      );

      const byNiche = {};
      for (const row of nicheRows) {
        byNiche[row.niche] = parseInt(row.count, 10);
      }

      return { totalProcessed: total, byNiche };
    } catch (error) {
      console.error('❌ Error fetching processed jobs stats:', error);
      return { totalProcessed: 0, byNiche: {} };
    }
  }

  /**
   * Clear old processed jobs (optional cleanup)
   */
  async clearOldProcessedJobs(daysOld = 30) {
    await this.ensureConnected();

    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const { rowCount } = await this.pool.query(
        'DELETE FROM processed_jobs WHERE created_at < $1',
        [cutoffDate.toISOString()]
      );

      return rowCount;
    } catch (error) {
      console.error('❌ Error clearing old processed jobs:', error);
      return 0;
    }
  }

  // ==================== Data To Export Operations ====================
  /**
   * Store job data before repo creation (Upwork campaigns only)
   */
  async storeDataToExport(exportData) {
    await this.ensureConnected();

    try {
      const id = nanoid();
      const now = new Date().toISOString();

      const { rows } = await this.pool.query(
        `INSERT INTO data_to_export (id, campaign_id, title, description, topics, readme, category, platform_domain, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9)
         RETURNING *`,
        [
          id, exportData.campaignId, exportData.title, exportData.description,
          JSON.stringify(exportData.topics || []), exportData.readme,
          exportData.category, exportData.platformDomain || 'None', now
        ]
      );

      console.log('✅ Data to export stored successfully');
      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error storing data to export:', error);
      throw error;
    }
  }

  /**
   * Get all export data for a specific campaign
   */
  async getExportDataByCampaign(campaignId) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        'SELECT * FROM data_to_export WHERE campaign_id = $1 ORDER BY created_at DESC',
        [campaignId]
      );

      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching export data:', error);
      throw error;
    }
  }

  /**
   * Get all export data across all campaigns
   */
  async getAllExportData() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        'SELECT * FROM data_to_export ORDER BY created_at DESC'
      );

      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching all export data:', error);
      throw error;
    }
  }

  /**
   * Delete export data for a campaign
   */
  async deleteExportDataByCampaign(campaignId) {
    await this.ensureConnected();

    try {
      await this.pool.query('DELETE FROM data_to_export WHERE campaign_id = $1', [campaignId]);
      console.log('✅ Export data deleted for campaign');
    } catch (error) {
      console.error('❌ Error deleting export data:', error);
      throw error;
    }
  }

  // ==================== Selected Jobs & Content Operations ====================
  async saveSelectedJob(jobData) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        `INSERT INTO jobs_selected (
          campaign_id, job_title, job_description, budget, viability, niche, platform, tool
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          jobData.campaignId,
          jobData.jobTitle,
          jobData.jobDescription,
          jobData.budget,
          jobData.viability || 'Yes',
          jobData.niche,
          jobData.platform,
          jobData.tool
        ]
      );
      console.log('✅ Selected job saved successfully in DB');
      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error saving selected job:', error);
      throw error;
    }
  }

  async saveProduct(jobId, content) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        `INSERT INTO product (job_id, content) VALUES ($1, $2) RETURNING *`,
        [jobId, content]
      );
      console.log('✅ Product page content saved successfully in DB');
      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error saving product:', error);
      throw error;
    }
  }

  async saveBlog(jobId, content) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        `INSERT INTO blog (job_id, content) VALUES ($1, $2) RETURNING *`,
        [jobId, content]
      );
      console.log('✅ Blog post content saved successfully in DB');
      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error saving blog:', error);
      throw error;
    }
  }

  async saveServices(jobId, content) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        `INSERT INTO services (job_id, content) VALUES ($1, $2) RETURNING *`,
        [jobId, content]
      );
      console.log('✅ Service page content saved successfully in DB');
      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error saving services:', error);
      throw error;
    }
  }

  async getUnreadViableJobs() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        `SELECT id, campaign_id, job_title, job_description, budget, viability, niche, platform, tool, is_read, created_at 
         FROM jobs_selected 
         WHERE viability = 'Yes' 
         ORDER BY created_at DESC 
         LIMIT 30`
      );
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error fetching unread viable jobs:', error);
      throw error;
    }
  }

  async markJobAsRead(id) {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        `UPDATE jobs_selected SET is_read = TRUE WHERE id = $1 RETURNING *`,
        [id]
      );
      if (rows.length === 0) {
        throw new Error(`Job ${id} not found`);
      }
      return toCamelCase(rows[0]);
    } catch (error) {
      console.error('❌ Error marking job as read:', error);
      throw error;
    }
  }

  async markAllJobsAsRead() {
    await this.ensureConnected();

    try {
      const { rows } = await this.pool.query(
        `UPDATE jobs_selected SET is_read = TRUE WHERE viability = 'Yes' AND is_read = FALSE RETURNING *`
      );
      return rows.map(toCamelCase);
    } catch (error) {
      console.error('❌ Error marking all jobs as read:', error);
      throw error;
    }
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
      this.connected = false;
      console.log('✅ PostgreSQL connection pool closed');
    }
  }
}


// Create singleton instance
const storage = new Storage();

// Connect on initialization
storage.connect().catch(error => {
  console.error('❌ Failed to initialize storage:', error);
  process.exit(1);
});

// Handle graceful shutdown
process.on('SIGINT', async () => {
  await storage.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await storage.close();
  process.exit(0);
});

export { storage };