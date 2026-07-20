import type { EmbeddingProviderConfig, EmbeddingProviderConfigApiRequest } from "./retrieval";
import type { WebSearchConfig, WebSearchConfigApiRequest } from "./search";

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
  webSearchConfig?: WebSearchConfig | null;
};

export type AnswerSource = {
  sourceId: string;
  sourceType: string;
  paperId: string | null;
  chunkId: string | null;
  chunkIndex: number | null;
  sectionTitle: string | null;
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
  parseQuality: string | null;
  score: number;
  snippet: string;
  title: string | null;
  url: string | null;
  sourceName: string | null;
  accessedAt: string | null;
  rank: number | null;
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
  webSearchEnabled: boolean;
  webSearchProvider: string | null;
  webSearchQuery: string | null;
  webSearchResultCount: number;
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
  source_type: string;
  paper_id: string | null;
  chunk_id: string | null;
  chunk_index: number | null;
  section_title: string | null;
  source_page_start: number | null;
  source_page_end: number | null;
  parse_quality: string | null;
  score: number;
  snippet: string;
  title: string | null;
  url: string | null;
  source_name: string | null;
  accessed_at: string | null;
  rank: number | null;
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
  web_search_enabled: boolean;
  web_search_provider: string | null;
  web_search_query: string | null;
  web_search_result_count: number;
};

export type LiteratureAnswerApiRequest = {
  question: string;
  paper_ids: string[] | null;
  top_k: number;
  embedding_provider_config: EmbeddingProviderConfigApiRequest;
  chat_provider_config: ChatProviderConfigApiRequest;
  web_search_config: WebSearchConfigApiRequest | null;
};
