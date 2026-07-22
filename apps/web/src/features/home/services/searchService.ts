import { apiBaseUrl } from "@/lib/apiClient";
import type {
  WebSearchApiResponse,
  WebSearchConfig,
  WebSearchConfigApiRequest,
  WebSearchRequest,
  WebSearchResponse,
  WebSearchResultApiResponse,
} from "../types/search";

type ApiErrorPayload = {
  detail?: {
    code?: string;
    message?: string;
  };
};

// 联网搜索只发送 query 和搜索配置，不发送整篇 PDF、完整草稿或本地文件路径。
export async function searchWebSources(request: WebSearchRequest): Promise<WebSearchResponse> {
  const response = await fetch(`${apiBaseUrl}/api/search/web`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: request.query,
      config_id: request.configId ?? null,
      count: request.count,
      timeout_seconds: request.timeoutSeconds,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "联网搜索失败");
  }

  const payload = (await response.json()) as WebSearchApiResponse;
  return {
    query: payload.query,
    provider: payload.provider,
    results: payload.results.map(mapWebSearchResult),
  };
}

// 会话问答会复用这个配置映射；query 为空时交给后端用用户问题作为搜索词。
export function mapWebSearchConfig(config: WebSearchConfig): WebSearchConfigApiRequest {
  return {
    enabled: config.enabled,
    config_id: config.configId ?? null,
    query: config.query?.trim() ? config.query.trim() : null,
    count: config.count,
    timeout_seconds: config.timeoutSeconds,
  };
}

// 搜索结果保留 URL、来源名、访问时间和排序，后续进入回答来源展示时可复核。
function mapWebSearchResult(result: WebSearchResultApiResponse) {
  return {
    sourceId: result.source_id,
    title: result.title,
    url: result.url,
    sourceName: result.source_name,
    snippet: result.snippet,
    accessedAt: result.accessed_at,
    rank: result.rank,
  };
}
