CREATE TABLE IF NOT EXISTS qa_conversations (
  id VARCHAR(36) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  last_message_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS qa_messages (
  id VARCHAR(36) PRIMARY KEY,
  conversation_id VARCHAR(36) NOT NULL REFERENCES qa_conversations(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'completed',
  web_search_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  web_search_query TEXT,
  top_k INTEGER,
  embedding_config_id VARCHAR(36),
  chat_config_id VARCHAR(36),
  retrieval_metadata JSONB,
  limitations JSONB,
  error_code VARCHAR(64),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS qa_message_sources (
  id VARCHAR(36) PRIMARY KEY,
  message_id VARCHAR(36) NOT NULL REFERENCES qa_messages(id) ON DELETE CASCADE,
  source_id VARCHAR(32) NOT NULL,
  source_type VARCHAR(32) NOT NULL,
  paper_id VARCHAR(36),
  chunk_id VARCHAR(36),
  chunk_index INTEGER,
  section_title TEXT,
  source_page_start INTEGER,
  source_page_end INTEGER,
  parse_quality VARCHAR(32),
  score DOUBLE PRECISION NOT NULL DEFAULT 0,
  snippet TEXT NOT NULL,
  title TEXT,
  url TEXT,
  source_name TEXT,
  accessed_at TEXT,
  rank INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS qa_message_evidence_items (
  id VARCHAR(36) PRIMARY KEY,
  message_id VARCHAR(36) NOT NULL REFERENCES qa_messages(id) ON DELETE CASCADE,
  claim TEXT NOT NULL,
  source_type VARCHAR(32) NOT NULL,
  source_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  confidence VARCHAR(20) NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_qa_conversations_updated_at ON qa_conversations (updated_at DESC);
CREATE INDEX IF NOT EXISTS ix_qa_messages_conversation_id ON qa_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS ix_qa_message_sources_message_id ON qa_message_sources (message_id);
CREATE INDEX IF NOT EXISTS ix_qa_message_evidence_items_message_id ON qa_message_evidence_items (message_id);
