/** 联网搜索配置，可被一次性问答和会话问答复用。 */
export type WebSearchConfig = {
  enabled: boolean;
  /** 指定 search provider 配置；为空时后端使用默认配置。 */
  configId?: string | null;
  /** 可选搜索词；为空时后端使用用户问题作为 query。 */
  query?: string | null;
  /** 请求的搜索结果数量。 */
  count: number;
  /** 第三方搜索服务超时时间。 */
  timeoutSeconds: number;
};

/** 后端联网搜索配置请求结构。 */
export type WebSearchConfigApiRequest = {
  enabled: boolean;
  config_id: string | null;
  query: string | null;
  count: number;
  timeout_seconds: number;
};

/** 独立联网搜索请求。 */
export type WebSearchRequest = {
  query: string;
  configId?: string | null;
  count: number;
  timeoutSeconds: number;
};

/** 单条联网搜索结果，进入回答前仍需用户复核原始 URL。 */
export type WebSearchResult = {
  sourceId: string;
  title: string;
  url: string;
  sourceName: string | null;
  /** 搜索结果摘要，不等同于可靠论文结论。 */
  snippet: string;
  /** 搜索执行时间，用于复核时判断时效。 */
  accessedAt: string;
  /** 搜索排序名次。 */
  rank: number;
};

/** 联网搜索响应。 */
export type WebSearchResponse = {
  query: string;
  provider: string;
  results: WebSearchResult[];
};

/** 后端搜索结果原始结构。 */
export type WebSearchResultApiResponse = {
  source_id: string;
  title: string;
  url: string;
  source_name: string | null;
  snippet: string;
  accessed_at: string;
  rank: number;
};

/** 后端搜索响应原始结构。 */
export type WebSearchApiResponse = {
  query: string;
  provider: string;
  results: WebSearchResultApiResponse[];
};
