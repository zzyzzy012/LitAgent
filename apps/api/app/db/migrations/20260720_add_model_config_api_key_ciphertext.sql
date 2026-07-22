/*
  API Key 从环境变量模式迁移到数据库加密存储模式。
  该列只保存密文，接口响应只能暴露 has_api_key，不能回显明文。
*/
ALTER TABLE model_configs
  ADD COLUMN IF NOT EXISTS api_key_ciphertext TEXT;
