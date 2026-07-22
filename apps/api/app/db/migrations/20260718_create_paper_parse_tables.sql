/*
  解析字段挂在 papers 主表上，方便资料库列表无需额外 join 就能展示处理状态。
  parsed_storage_key 指向解析后的 Markdown 快照，仍然只保存相对 storage key。
*/
ALTER TABLE papers
  ADD COLUMN IF NOT EXISTS parse_status VARCHAR(32) NOT NULL DEFAULT 'not_parsed',
  ADD COLUMN IF NOT EXISTS parse_quality VARCHAR(32),
  ADD COLUMN IF NOT EXISTS parsed_storage_key TEXT,
  ADD COLUMN IF NOT EXISTS section_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS chunk_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS parse_error_code VARCHAR(64),
  ADD COLUMN IF NOT EXISTS parse_error_message TEXT,
  ADD COLUMN IF NOT EXISTS parsed_at TIMESTAMPTZ;

/*
  paper_sections 保存 PDF 解析出的章节顺序和页码范围。
  section_index 保留原文结构顺序，页码范围用于人工复核引用位置。
*/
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

/*
  paper_chunks 是 RAG 检索和引用追踪的核心表。
  每个 chunk 必须绑定 paper、章节标题、页码范围和解析质量，避免回答只剩不可追溯的纯文本。
*/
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
