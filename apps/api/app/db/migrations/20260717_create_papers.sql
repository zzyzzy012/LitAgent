/*
  papers 是上传资料的主表，只保存前端列表和后续处理需要的元信息。
  storage_key 使用相对路径，避免把用户本机绝对路径暴露给前端或历史记录。
*/
CREATE TABLE IF NOT EXISTS papers (
  id VARCHAR(36) PRIMARY KEY,
  original_filename VARCHAR(255) NOT NULL,
  /*
    stored_filename 是服务端规范化后的文件名；storage_key 指向本地 storage 下的资料位置。
    后端后续解析 PDF 时依赖 storage_key 定位文件。
  */
  stored_filename VARCHAR(255) NOT NULL,
  storage_key TEXT NOT NULL,
  /*
    MIME、扩展名、大小和 sha256 用于上传校验、资料展示以及后续去重审计。
    当前只有 PDF 会进入自动解析、切分和向量入库流程。
  */
  mime_type VARCHAR(120) NOT NULL,
  file_extension VARCHAR(20) NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 VARCHAR(64) NOT NULL,
  upload_status VARCHAR(32) NOT NULL DEFAULT 'uploaded',
  title VARCHAR(500),
  authors JSONB,
  published_year INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_papers_created_at ON papers (created_at DESC);
