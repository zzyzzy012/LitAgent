CREATE TABLE IF NOT EXISTS paper_ingest_jobs (
    id VARCHAR(36) PRIMARY KEY,
    paper_id VARCHAR(36) NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
    status VARCHAR(32) NOT NULL DEFAULT 'queued',
    stage VARCHAR(32) NOT NULL DEFAULT 'queued',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    error_code VARCHAR(64),
    error_message TEXT,
    embedding_config_id VARCHAR(36),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    locked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_paper_ingest_jobs_paper_id
    ON paper_ingest_jobs(paper_id);

CREATE INDEX IF NOT EXISTS ix_paper_ingest_jobs_status
    ON paper_ingest_jobs(status);

CREATE INDEX IF NOT EXISTS ix_paper_ingest_jobs_status_created_at
    ON paper_ingest_jobs(status, created_at);
