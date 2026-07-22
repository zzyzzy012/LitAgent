CREATE EXTENSION IF NOT EXISTS vector;

/*
  paper_embeddings 保存每个 chunk 的向量以及生成该向量的 provider/model/dimension。
  当前 pgvector 字段固定 VECTOR(768)，入库和检索必须使用同一维度配置。
*/
CREATE TABLE IF NOT EXISTS paper_embeddings (
  id VARCHAR(36) PRIMARY KEY,
  paper_id VARCHAR(36) NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  chunk_id VARCHAR(36) NOT NULL REFERENCES paper_chunks(id) ON DELETE CASCADE,
  /*
    embedding 是相似度检索使用的向量值，不返回给前端。
    embedding_model/model_provider 用于防止不同模型生成的向量混在一起检索。
  */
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

/*
  ivfflat 余弦索引用于加速资料库相似度检索。
  lists 数量是初版默认值，数据量明显增长后需要结合实际规模重新调优。
*/
CREATE INDEX IF NOT EXISTS ix_paper_embeddings_vector
  ON paper_embeddings USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
