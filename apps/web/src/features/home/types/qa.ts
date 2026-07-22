import type { WebSearchConfig, WebSearchConfigApiRequest } from "./search";

/** 一次性资料库问答请求，不写入首页会话历史。 */
export type LiteratureAnswerRequest = {
  question: string;
  /** 限定检索的资料范围；为空时检索全局资料库。 */
  paperIds?: string[] | null;
  /** 本轮 RAG 最多取回的文献片段数量。 */
  topK?: number;
  /** 指定 embedding 配置；为空时后端使用默认配置。 */
  embeddingConfigId?: string | null;
  /** 指定 chat 配置；为空时后端使用默认配置。 */
  chatConfigId?: string | null;
  /** 联网搜索配置；为空或 disabled 时不会调用第三方搜索。 */
  webSearchConfig?: WebSearchConfig | null;
};

/** 回答中可展示、可复核的单个来源，可能来自上传文献或联网搜索。 */
export type AnswerSource = {
  sourceId: string;
  /** uploaded_paper / web_search，用于决定前端展示页码还是 URL。 */
  sourceType: string;
  paperId: string | null;
  chunkId: string | null;
  /** chunk 在原文切分结果中的顺序，用于定位上下文。 */
  chunkIndex: number | null;
  /** 上传文献来源的章节标题，联网来源为空。 */
  sectionTitle: string | null;
  /** 上传文献来源的起止页码，是引用复核的关键字段。 */
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
  /** PDF 解析质量标记，低质量来源需要人工回看原文。 */
  parseQuality: string | null;
  /** 检索相似度或搜索排序折算分数，不等同于事实可信度。 */
  score: number;
  /** 发送给模型和展示给用户的来源片段，已由后端截断。 */
  snippet: string;
  title: string | null;
  url: string | null;
  /** 联网搜索来源名，例如站点或搜索结果 profile。 */
  sourceName: string | null;
  /** 联网结果访问时间，便于复核时判断时效。 */
  accessedAt: string | null;
  /** 联网搜索排序名次。 */
  rank: number | null;
};

/** 将回答中的关键观点绑定到来源 ID 的证据映射。 */
export type EvidenceMapItem = {
  /** 模型认为需要说明依据的关键观点。 */
  claim: string;
  /** 来源类型，model_summary 只能表示归纳，不应伪装成外部事实来源。 */
  sourceType: string;
  /** claim 对应的 P1/W1 等来源 ID。 */
  sourceIds: string[];
  /** high / medium / low，由模型给出并经后端清洗。 */
  confidence: string;
  /** 证据边界、冲突或人工复核提示。 */
  note: string | null;
};

/** 本轮回答使用的检索配置和结果概览。 */
export type AnswerRetrievalMetadata = {
  /** 实际使用的 embedding 模型。 */
  embeddingModel: string;
  /** 当前向量库固定为 768 维，前后端都需要展示这个约束。 */
  embeddingDimension: number;
  /** 实际调用的 embedding provider。 */
  modelProvider: string;
  /** 本轮检索请求的 topK。 */
  topK: number;
  /** 本地文献来源和联网来源合计数量。 */
  resultCount: number;
  /** 是否开启联网搜索。 */
  webSearchEnabled: boolean;
  /** 实际联网搜索 provider；关闭时为空。 */
  webSearchProvider: string | null;
  /** 实际发送给搜索 API 的 query。 */
  webSearchQuery: string | null;
  /** 联网搜索返回并进入回答上下文的来源数量。 */
  webSearchResultCount: number;
};

/** 一次性问答响应，包含答案、来源、证据映射和检索元数据。 */
export type LiteratureAnswerResponse = {
  question: string;
  answer: string;
  sources: AnswerSource[];
  evidenceMap: EvidenceMapItem[];
  limitations: string[];
  retrieval: AnswerRetrievalMetadata;
};

/** 后端一次性问答响应原始结构，保留 snake_case 供 service 层集中转换。 */
export type LiteratureAnswerApiResponse = {
  question: string;
  answer: string;
  sources: AnswerSourceApiResponse[];
  evidence_map: EvidenceMapItemApiResponse[];
  limitations: string[];
  retrieval: AnswerRetrievalMetadataApiResponse;
};

/** 后端来源响应原始结构。 */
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

/** 后端 evidence map 原始结构。 */
export type EvidenceMapItemApiResponse = {
  claim: string;
  source_type: string;
  source_ids: string[];
  confidence: string;
  note: string | null;
};

/** 后端检索元数据原始结构。 */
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

/** 一次性问答请求的后端结构，目前由 service 层构造。 */
export type LiteratureAnswerApiRequest = {
  question: string;
  paper_ids: string[] | null;
  top_k: number;
  embedding_config_id: string | null;
  chat_config_id: string | null;
  web_search_config: WebSearchConfigApiRequest | null;
};

/** 首页左侧会话列表使用的摘要信息。 */
export type QaConversationSummary = {
  id: string;
  title: string;
  /** active 等后端状态，后续可扩展归档或锁定。 */
  status: string;
  /** 最近一条消息时间，用于排序和侧栏展示。 */
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** 会话下用户与助手消息总数。 */
  messageCount: number;
};

export type QaMessageStatus = "completed" | "generating" | "failed";
export type QaMessageRole = "user" | "assistant";

/** 单条问答消息，助手消息会携带来源、证据映射和检索元数据。 */
export type QaMessage = {
  id: string;
  conversationId: string;
  role: QaMessageRole;
  content: string;
  /** generating 表示后端已创建占位消息但尚未完成模型调用。 */
  status: QaMessageStatus;
  /** 本条消息是否启用了联网搜索。 */
  webSearchEnabled: boolean;
  /** 本条消息实际使用的搜索词；开启联网搜索时固定为用户问题。 */
  webSearchQuery: string | null;
  /** 本条消息的本地文献检索数量设置。 */
  topK: number | null;
  /** 本条消息使用的模型配置快照 ID。 */
  embeddingConfigId: string | null;
  chatConfigId: string | null;
  /** 后端保存的本轮检索概览。 */
  retrieval: AnswerRetrievalMetadata | null;
  /** 证据不足、低质量解析、联网摘要等人工复核提示。 */
  limitations: string[];
  /** 失败时的稳定错误码和用户可读错误。 */
  errorCode: string | null;
  errorMessage: string | null;
  /** 回答完成后保存的来源快照。 */
  sources: AnswerSource[];
  /** 回答完成后保存的观点-来源映射。 */
  evidenceMap: EvidenceMapItem[];
  createdAt: string;
  updatedAt: string;
};

/** 当前打开的会话详情。 */
export type QaConversationDetail = {
  conversation: QaConversationSummary;
  messages: QaMessage[];
};

/** 后端会话列表响应。 */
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

/** 后端会话摘要原始结构。 */
export type QaConversationSummaryApiResponse = {
  id: string;
  title: string;
  status: string;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
  message_count: number;
};

/** 后端消息原始结构。 */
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

/** 在已有会话中创建一轮问答的前端请求。 */
export type CreateQaConversationMessageRequest = {
  question: string;
  /** 限定检索资料；为空时使用全局资料库。 */
  paperIds?: string[] | null;
  /** 本轮本地文献检索数量。 */
  topK?: number;
  /** 指定模型配置；为空时使用默认配置。 */
  embeddingConfigId?: string | null;
  chatConfigId?: string | null;
  /** 是否把问题发送给联网搜索 provider。 */
  webSearchEnabled: boolean;
  webSearchConfigId?: string | null;
  /** 联网搜索结果数量和超时设置。 */
  webSearchCount?: number;
  webSearchTimeoutSeconds?: number;
};
