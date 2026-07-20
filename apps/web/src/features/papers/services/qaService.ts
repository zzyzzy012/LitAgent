import { apiBaseUrl } from "@/lib/apiClient";
import type {
  AnswerSourceApiResponse,
  ChatProviderConfig,
  ChatProviderConfigApiRequest,
  EvidenceMapItemApiResponse,
  LiteratureAnswerApiResponse,
  LiteratureAnswerRequest,
  LiteratureAnswerResponse,
} from "../types/qa";
import type { EmbeddingProviderConfig, EmbeddingProviderConfigApiRequest } from "../types/retrieval";
import { mapWebSearchConfig } from "./searchService";

type ApiErrorPayload = {
  detail?: {
    code?: string;
    message?: string;
  };
};

export async function answerLiteratureQuestion(
  request: LiteratureAnswerRequest,
): Promise<LiteratureAnswerResponse> {
  const response = await fetch(`${apiBaseUrl}/api/retrieval/answers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question: request.question,
      paper_ids: request.paperIds ?? null,
      top_k: request.topK ?? 8,
      embedding_provider_config: mapEmbeddingProviderConfig(request.embeddingProviderConfig),
      chat_provider_config: mapChatProviderConfig(request.chatProviderConfig),
      web_search_config: request.webSearchConfig ? mapWebSearchConfig(request.webSearchConfig) : null,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "文献问答失败");
  }

  const payload = (await response.json()) as LiteratureAnswerApiResponse;
  return {
    question: payload.question,
    answer: payload.answer,
    sources: payload.sources.map(mapAnswerSource),
    evidenceMap: payload.evidence_map.map(mapEvidenceMapItem),
    limitations: payload.limitations,
    retrieval: {
      embeddingModel: payload.retrieval.embedding_model,
      embeddingDimension: payload.retrieval.embedding_dimension,
      modelProvider: payload.retrieval.model_provider,
      topK: payload.retrieval.top_k,
      resultCount: payload.retrieval.result_count,
      webSearchEnabled: payload.retrieval.web_search_enabled,
      webSearchProvider: payload.retrieval.web_search_provider,
      webSearchQuery: payload.retrieval.web_search_query,
      webSearchResultCount: payload.retrieval.web_search_result_count,
    },
  };
}

function mapEmbeddingProviderConfig(config: EmbeddingProviderConfig): EmbeddingProviderConfigApiRequest {
  return {
    provider: config.provider,
    model: config.model,
    api_key: config.apiKey?.trim() ? config.apiKey.trim() : null,
    base_url: config.baseUrl?.trim() ? config.baseUrl.trim() : null,
    dimension: config.dimension,
    timeout_seconds: config.timeoutSeconds,
  };
}

function mapChatProviderConfig(config: ChatProviderConfig): ChatProviderConfigApiRequest {
  return {
    provider: config.provider,
    model: config.model,
    api_key: config.apiKey?.trim() ? config.apiKey.trim() : null,
    base_url: config.baseUrl?.trim() ? config.baseUrl.trim() : null,
    timeout_seconds: config.timeoutSeconds,
  };
}

function mapAnswerSource(source: AnswerSourceApiResponse) {
  return {
    sourceId: source.source_id,
    sourceType: source.source_type,
    paperId: source.paper_id,
    chunkId: source.chunk_id,
    chunkIndex: source.chunk_index,
    sectionTitle: source.section_title,
    sourcePageStart: source.source_page_start,
    sourcePageEnd: source.source_page_end,
    parseQuality: source.parse_quality,
    score: source.score,
    snippet: source.snippet,
    title: source.title,
    url: source.url,
    sourceName: source.source_name,
    accessedAt: source.accessed_at,
    rank: source.rank,
  };
}

function mapEvidenceMapItem(item: EvidenceMapItemApiResponse) {
  return {
    claim: item.claim,
    sourceType: item.source_type,
    sourceIds: item.source_ids,
    confidence: item.confidence,
    note: item.note,
  };
}
