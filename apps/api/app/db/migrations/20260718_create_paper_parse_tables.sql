ALTER TABLE papers
  ADD COLUMN IF NOT EXISTS parse_status VARCHAR(32) NOT NULL DEFAULT 'not_parsed',
  ADD COLUMN IF NOT EXISTS parse_quality VARCHAR(32),
  ADD COLUMN IF NOT EXISTS parsed_storage_key TEXT,
  ADD COLUMN IF NOT EXISTS section_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS chunk_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS parse_error_code VARCHAR(64),
  ADD COLUMN IF NOT EXISTS parse_error_message TEXT,
  ADD COLUMN IF NOT EXISTS parsed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS paper_sections (
  id VARCHAR(36) PRIMARY KEY,
  paper_id VARCHAR(36) NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  section_index INTEGER NOT NULL,
  title TEXT NOT NULL,
  source_page_start INTEGER,
  source_page_end INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_paper_sections_paper_index UNIQUE (paper_id, section_index)
);

CREATE TABLE IF NOT EXISTS paper_chunks (
  id VARCHAR(36) PRIMARY KEY,
  paper_id VARCHAR(36) NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  section_id VARCHAR(36) REFERENCES paper_sections(id) ON DELETE SET NULL,
  chunk_index INTEGER NOT NULL,
  section_title TEXT,
  chunk_text TEXT NOT NULL,
  source_page_start INTEGER,
  source_page_end INTEGER,
  parse_quality VARCHAR(32) NOT NULL DEFAULT 'medium',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_paper_chunks_paper_index UNIQUE (paper_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS ix_paper_sections_paper_id ON paper_sections (paper_id);
CREATE INDEX IF NOT EXISTS ix_paper_chunks_paper_id ON paper_chunks (paper_id);
CREATE INDEX IF NOT EXISTS ix_paper_chunks_section_id ON paper_chunks (section_id);
