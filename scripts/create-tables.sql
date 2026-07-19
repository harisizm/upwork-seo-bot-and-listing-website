-- Create all tables for the Upwork SEO Bot (PostgreSQL migration)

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

CREATE TABLE IF NOT EXISTS logs (
    id VARCHAR(255) PRIMARY KEY,
    campaign_id VARCHAR(255) NOT NULL,
    level VARCHAR(20),
    message TEXT,
    timestamp BIGINT,
    created_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_logs_campaign_timestamp ON logs(campaign_id, timestamp DESC);

CREATE TABLE IF NOT EXISTS gpt_accounts (
    id VARCHAR(255) PRIMARY KEY,
    name TEXT NOT NULL,
    cookies JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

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

-- TASK 7 TABLES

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
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES jobs_selected(id),
    content TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES jobs_selected(id),
    content TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES jobs_selected(id),
    content TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);
