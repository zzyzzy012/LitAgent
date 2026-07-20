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

export async function searchWebSources(request: WebSearchRequest): Promise<WebSearchResponse> {
  const response = await fetch(`${apiBaseUrl}/api/search/web`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: request.query,
      provider: request.provider,
      api_key: request.apiKey?.trim() ? request.apiKey.trim() : null,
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

export function mapWebSearchConfig(config: WebSearchConfig): WebSearchConfigApiRequest {
  return {
    enabled: config.enabled,
    provider: config.provider,
    api_key: config.apiKey?.trim() ? config.apiKey.trim() : null,
    query: config.query?.trim() ? config.query.trim() : null,
    count: config.count,
    timeout_seconds: config.timeoutSeconds,
  };
}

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
