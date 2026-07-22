import type { WebSearchConfig, WebSearchConfigApiRequest } from "./search";

export type LiteratureAnswerRequest = {
  question: string;
  paperIds?: string[] | null;
  topK?: number;
  embeddingConfigId?: string | null;
  chatConfigId?: string | null;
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
  embedding_config_id: string | null;
  chat_config_id: string | null;
  web_search_config: WebSearchConfigApiRequest | null;
};

export type QaConversationSummary = {
  id: string;
  title: string;
  status: string;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
};

export type QaMessageStatus = "completed" | "generating" | "failed";
export type QaMessageRole = "user" | "assistant";

export type QaMessage = {
  id: string;
  conversationId: string;
  role: QaMessageRole;
  content: string;
  status: QaMessageStatus;
  webSearchEnabled: boolean;
  webSearchQuery: string | null;
  topK: number | null;
  embeddingConfigId: string | null;
  chatConfigId: string | null;
  retrieval: AnswerRetrievalMetadata | null;
  limitations: string[];
  errorCode: string | null;
  errorMessage: string | null;
  sources: AnswerSource[];
  evidenceMap: EvidenceMapItem[];
  createdAt: string;
  updatedAt: string;
};

export type QaConversationDetail = {
  conversation: QaConversationSummary;
  messages: QaMessage[];
};

export type QaConversationListApiResponse = {
  conversations: QaConversationSummaryApiResponse[];
};

export type QaConversationCreateApiResponse = {
  conversation: QaConversationSummaryApiResponse;
};

export type QaConversationUpdateApiResponse = {
  conversation: QaConversationSummaryApiResponse;
};

export type QaConversationDeleteApiResponse = {
  conversation_id: string;
  deleted: boolean;
};

export type QaConversationDetailApiResponse = {
  conversation: QaConversationSummaryApiResponse;
  messages: QaMessageApiResponse[];
};

export type QaConversationMessageCreateApiResponse = QaConversationDetailApiResponse;

export type QaConversationSummaryApiResponse = {
  id: string;
  title: string;
  status: string;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
  message_count: number;
};

export type QaMessageApiResponse = {
  id: string;
  conversation_id: string;
  role: QaMessageRole;
  content: string;
  status: QaMessageStatus;
  web_search_enabled: boolean;
  web_search_query: string | null;
  top_k: number | null;
  embedding_config_id: string | null;
  chat_config_id: string | null;
  retrieval: AnswerRetrievalMetadataApiResponse | null;
  limitations: string[];
  error_code: string | null;
  error_message: string | null;
  sources: AnswerSourceApiResponse[];
  evidence_map: EvidenceMapItemApiResponse[];
  created_at: string;
  updated_at: string;
};

export type CreateQaConversationMessageRequest = {
  question: string;
  paperIds?: string[] | null;
  topK?: number;
  embeddingConfigId?: string | null;
  chatConfigId?: string | null;
  webSearchEnabled: boolean;
  webSearchConfigId?: string | null;
  webSearchCount?: number;
  webSearchTimeoutSeconds?: number;
};
