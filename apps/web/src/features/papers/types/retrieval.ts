export type EmbeddingProviderConfig = {
  provider: string;
  model: string;
  apiKey?: string | null;
  baseUrl?: string | null;
  dimension: number;
  timeoutSeconds: number;
};

export type EmbeddingProviderConfigApiRequest = {
  provider: string;
  model: string;
  api_key: string | null;
  base_url: string | null;
  dimension: number;
  timeout_seconds: number;
};

export type PaperEmbeddingBuildRequest = {
  providerConfig: EmbeddingProviderConfig;
};

export type PaperEmbeddingBuildResponse = {
  paperId: string;
  embeddedCount: number;
  skippedCount: number;
  embeddingModel: string;
  embeddingDimension: number;
  modelProvider: string;
};

export type PaperEmbeddingBuildApiResponse = {
  paper_id: string;
  embedded_count: number;
  skipped_count: number;
  embedding_model: string;
  embedding_dimension: number;
  model_provider: string;
};

export type RetrievalQueryRequest = {
  query: string;
  paperIds?: string[] | null;
  topK?: number;
  providerConfig: EmbeddingProviderConfig;
};

export type RetrievedChunk = {
  paperId: string;
  chunkId: string;
  chunkIndex: number;
  chunkText: string;
  sectionTitle: string | null;
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
  parseQuality: string;
  score: number;
  embeddingModel: string;
  embeddingDimension: number;
  modelProvider: string;
};

export type RetrievalQueryResponse = {
  query: string;
  results: RetrievedChunk[];
  embeddingModel: string;
  embeddingDimension: number;
  modelProvider: string;
};

export type RetrievedChunkApiResponse = {
  paper_id: string;
  chunk_id: string;
  chunk_index: number;
  chunk_text: string;
  section_title: string | null;
  source_page_start: number | null;
  source_page_end: number | null;
  parse_quality: string;
  score: number;
  embedding_model: string;
  embedding_dimension: number;
  model_provider: string;
};

export type RetrievalQueryApiResponse = {
  query: string;
  results: RetrievedChunkApiResponse[];
  embedding_model: string;
  embedding_dimension: number;
  model_provider: string;
};
