CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS paper_embeddings (
  id VARCHAR(36) PRIMARY KEY,
  paper_id VARCHAR(36) NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  chunk_id VARCHAR(36) NOT NULL REFERENCES paper_chunks(id) ON DELETE CASCADE,
  embedding VECTOR(768) NOT NULL,
  embedding_model VARCHAR(120) NOT NULL,
  embedding_dimension INTEGER NOT NULL,
  model_provider VARCHAR(80) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_paper_embeddings_chunk_model UNIQUE (chunk_id, embedding_model, model_provider)
);

CREATE INDEX IF NOT EXISTS ix_paper_embeddings_paper_id ON paper_embeddings (paper_id);
CREATE INDEX IF NOT EXISTS ix_paper_embeddings_chunk_id ON paper_embeddings (chunk_id);

CREATE INDEX IF NOT EXISTS ix_paper_embeddings_vector
  ON paper_embeddings USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
