ALTER TABLE model_configs
  ADD COLUMN IF NOT EXISTS api_key_ciphertext TEXT;
