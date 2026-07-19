import type { EmbeddingProviderConfig, EmbeddingProviderConfigApiRequest } from "./retrieval";

export type ChatProviderConfig = {
  provider: string;
  model: string;
  apiKey?: string | null;
  baseUrl?: string | null;
  timeoutSeconds: number;
};

export type ChatProviderConfigApiRequest = {
  provider: string;
  model: string;
  api_key: string | null;
  base_url: string | null;
  timeout_seconds: number;
};

export type LiteratureAnswerRequest = {
  question: string;
  paperIds?: string[] | null;
  topK?: number;
  embeddingProviderConfig: EmbeddingProviderConfig;
  chatProviderConfig: ChatProviderConfig;
};

export type AnswerSource = {
  sourceId: string;
  paperId: string;
  chunkId: string;
  chunkIndex: number;
  sectionTitle: string | null;
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
  parseQuality: string;
  score: number;
  snippet: string;
};

export type EvidenceMapItem = {
  claim: string;
  sourceType: string;
  sourceIds: string[];
  confidence: string;
  note: string | null;
};

export type AnswerRetrievalMetadata = {
  embeddingModel: string;
  embeddingDimension: number;
  modelProvider: string;
  topK: number;
  resultCount: number;
};

export type LiteratureAnswerResponse = {
  question: string;
  answer: string;
  sources: AnswerSource[];
  evidenceMap: EvidenceMapItem[];
  limitations: string[];
  retrieval: AnswerRetrievalMetadata;
};

export type LiteratureAnswerApiResponse = {
  question: string;
  answer: string;
  sources: AnswerSourceApiResponse[];
  evidence_map: EvidenceMapItemApiResponse[];
  limitations: string[];
  retrieval: AnswerRetrievalMetadataApiResponse;
};

export type AnswerSourceApiResponse = {
  source_id: string;
  paper_id: string;
  chunk_id: string;
  chunk_index: number;
  section_title: string | null;
  source_page_start: number | null;
  source_page_end: number | null;
  parse_quality: string;
  score: number;
  snippet: string;
};

export type EvidenceMapItemApiResponse = {
  claim: string;
  source_type: string;
  source_ids: string[];
  confidence: string;
  note: string | null;
};

export type AnswerRetrievalMetadataApiResponse = {
  embedding_model: string;
  embedding_dimension: number;
  model_provider: string;
  top_k: number;
  result_count: number;
};

export type LiteratureAnswerApiRequest = {
  question: string;
  paper_ids: string[] | null;
  top_k: number;
  embedding_provider_config: EmbeddingProviderConfigApiRequest;
  chat_provider_config: ChatProviderConfigApiRequest;
};
