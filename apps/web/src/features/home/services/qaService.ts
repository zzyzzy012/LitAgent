import { apiBaseUrl } from "@/lib/apiClient";
import type {
  AnswerSourceApiResponse,
  CreateQaConversationMessageRequest,
  EvidenceMapItemApiResponse,
  QaConversationCreateApiResponse,
  QaConversationDeleteApiResponse,
  QaConversationDetail,
  QaConversationDetailApiResponse,
  QaConversationListApiResponse,
  QaConversationMessageCreateApiResponse,
  QaConversationSummary,
  QaConversationSummaryApiResponse,
  QaConversationUpdateApiResponse,
  QaMessageApiResponse,
  LiteratureAnswerApiResponse,
  LiteratureAnswerRequest,
  LiteratureAnswerResponse,
} from "../types/qa";
import { mapWebSearchConfig } from "./searchService";

type ApiErrorPayload = {
  detail?: {
    code?: string;
    message?: string;
  };
};

/**
 * 一次性文献问答接口：用于不落入会话历史的问答场景。
 * 前端只发送问题、筛选条件和模型配置 ID，后端负责检索、生成、来源和 evidence map。
 */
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
      embedding_config_id: request.embeddingConfigId ?? null,
      chat_config_id: request.chatConfigId ?? null,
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

// 会话接口统一在 service 层完成 snake_case 到 camelCase 的转换，让组件只处理前端字段。
export async function listQaConversations(): Promise<QaConversationSummary[]> {
  const response = await fetch(`${apiBaseUrl}/api/qa-conversations`, {
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "会话列表加载失败");
  }

  const payload = (await response.json()) as QaConversationListApiResponse;
  return payload.conversations.map(mapQaConversationSummary);
}

export async function createQaConversation(title?: string): Promise<QaConversationSummary> {
  const response = await fetch(`${apiBaseUrl}/api/qa-conversations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: title ?? null,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "新建会话失败");
  }

  const payload = (await response.json()) as QaConversationCreateApiResponse;
  return mapQaConversationSummary(payload.conversation);
}

export async function updateQaConversation(conversationId: string, title: string): Promise<QaConversationSummary> {
  const response = await fetch(`${apiBaseUrl}/api/qa-conversations/${conversationId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "重命名会话失败");
  }

  const payload = (await response.json()) as QaConversationUpdateApiResponse;
  return mapQaConversationSummary(payload.conversation);
}

export async function deleteQaConversation(conversationId: string): Promise<boolean> {
  const response = await fetch(`${apiBaseUrl}/api/qa-conversations/${conversationId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "删除会话失败");
  }

  const payload = (await response.json()) as QaConversationDeleteApiResponse;
  return payload.deleted;
}

export async function getQaConversation(conversationId: string): Promise<QaConversationDetail> {
  const response = await fetch(`${apiBaseUrl}/api/qa-conversations/${conversationId}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "会话详情加载失败");
  }

  const payload = (await response.json()) as QaConversationDetailApiResponse;
  return mapQaConversationDetail(payload);
}

export async function createQaConversationMessage(
  conversationId: string,
  request: CreateQaConversationMessageRequest,
): Promise<QaConversationDetail> {
  const response = await fetch(`${apiBaseUrl}/api/qa-conversations/${conversationId}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question: request.question,
      paper_ids: request.paperIds ?? null,
      top_k: request.topK ?? 8,
      embedding_config_id: request.embeddingConfigId ?? null,
      chat_config_id: request.chatConfigId ?? null,
      web_search_enabled: request.webSearchEnabled,
      web_search_config_id: request.webSearchConfigId ?? null,
      web_search_count: request.webSearchCount ?? 5,
      web_search_timeout_seconds: request.webSearchTimeoutSeconds ?? 20,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "提交问题失败");
  }

  const payload = (await response.json()) as QaConversationMessageCreateApiResponse;
  return mapQaConversationDetail(payload);
}

// 来源映射必须保留 paper_id、chunk_id、页码和 URL 等字段，回答展示和引用复核都依赖这些信息。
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

// evidence map 用来把回答中的关键观点和上传文献、联网搜索或模型归纳来源绑定。
function mapEvidenceMapItem(item: EvidenceMapItemApiResponse) {
  return {
    claim: item.claim,
    sourceType: item.source_type,
    sourceIds: item.source_ids,
    confidence: item.confidence,
    note: item.note,
  };
}

// 后端返回完整会话详情时，统一在这里转换消息、来源、检索元数据和错误状态。
function mapQaConversationDetail(payload: QaConversationDetailApiResponse): QaConversationDetail {
  return {
    conversation: mapQaConversationSummary(payload.conversation),
    messages: payload.messages.map(mapQaMessage),
  };
}

function mapQaConversationSummary(conversation: QaConversationSummaryApiResponse): QaConversationSummary {
  return {
    id: conversation.id,
    title: conversation.title,
    status: conversation.status,
    lastMessageAt: conversation.last_message_at,
    createdAt: conversation.created_at,
    updatedAt: conversation.updated_at,
    messageCount: conversation.message_count,
  };
}

function mapQaMessage(message: QaMessageApiResponse) {
  return {
    id: message.id,
    conversationId: message.conversation_id,
    role: message.role,
    content: message.content,
    status: message.status,
    webSearchEnabled: message.web_search_enabled,
    webSearchQuery: message.web_search_query,
    topK: message.top_k,
    embeddingConfigId: message.embedding_config_id,
    chatConfigId: message.chat_config_id,
    retrieval: message.retrieval
      ? {
          embeddingModel: message.retrieval.embedding_model,
          embeddingDimension: message.retrieval.embedding_dimension,
          modelProvider: message.retrieval.model_provider,
          topK: message.retrieval.top_k,
          resultCount: message.retrieval.result_count,
          webSearchEnabled: message.retrieval.web_search_enabled,
          webSearchProvider: message.retrieval.web_search_provider,
          webSearchQuery: message.retrieval.web_search_query,
          webSearchResultCount: message.retrieval.web_search_result_count,
        }
      : null,
    limitations: message.limitations,
    errorCode: message.error_code,
    errorMessage: message.error_message,
    sources: message.sources.map(mapAnswerSource),
    evidenceMap: message.evidence_map.map(mapEvidenceMapItem),
    createdAt: message.created_at,
    updatedAt: message.updated_at,
  };
}
