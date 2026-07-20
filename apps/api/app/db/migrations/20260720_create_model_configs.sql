CREATE TABLE IF NOT EXISTS model_configs (
  id VARCHAR(36) PRIMARY KEY,
  usage_type VARCHAR(32) NOT NULL,
  provider VARCHAR(80) NOT NULL,
  display_name VARCHAR(160) NOT NULL,
  model_name VARCHAR(160) NOT NULL,
  base_url VARCHAR(300),
  api_key_env_name VARCHAR(120) NOT NULL,
  embedding_dimension INTEGER,
  timeout_seconds INTEGER NOT NULL DEFAULT 60,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_model_configs_usage_provider_model UNIQUE (usage_type, provider, model_name)
);

CREATE INDEX IF NOT EXISTS ix_model_configs_usage_type ON model_configs (usage_type);
CREATE INDEX IF NOT EXISTS ix_model_configs_default_usage ON model_configs (usage_type, is_default);

INSERT INTO model_configs (
  id,
  usage_type,
  provider,
  display_name,
  model_name,
  base_url,
  api_key_env_name,
  embedding_dimension,
  timeout_seconds,
  is_default,
  is_enabled
) VALUES
  (
    '00000000-0000-0000-0000-000000000101',
    'embedding',
    'gemini',
    'Gemini Embedding',
    'gemini/gemini-embedding-001',
    NULL,
    'DATABASE_ENCRYPTED_API_KEY',
    768,
    30,
    TRUE,
    TRUE
  ),
  (
    '00000000-0000-0000-0000-000000000201',
    'chat',
    'deepseek',
    'DeepSeek Chat',
    'deepseek/deepseek-chat',
    NULL,
    'DATABASE_ENCRYPTED_API_KEY',
    NULL,
    60,
    TRUE,
    TRUE
  ),
  (
    '00000000-0000-0000-0000-000000000301',
    'search',
    'brave',
    'Brave Search',
    'brave-search',
    NULL,
    'DATABASE_ENCRYPTED_API_KEY',
    NULL,
    20,
    TRUE,
    TRUE
  )
ON CONFLICT (usage_type, provider, model_name) DO NOTHING;
