export type PaperEmbeddingBuildRequest = {
  configId?: string | null;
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
  configId?: string | null;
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
