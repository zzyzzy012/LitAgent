export type WebSearchConfig = {
  enabled: boolean;
  provider: string;
  apiKey?: string | null;
  query?: string | null;
  count: number;
  timeoutSeconds: number;
};

export type WebSearchConfigApiRequest = {
  enabled: boolean;
  provider: string;
  api_key: string | null;
  query: string | null;
  count: number;
  timeout_seconds: number;
};

export type WebSearchRequest = {
  query: string;
  provider: string;
  apiKey?: string | null;
  count: number;
  timeoutSeconds: number;
};

export type WebSearchResult = {
  sourceId: string;
  title: string;
  url: string;
  sourceName: string | null;
  snippet: string;
  accessedAt: string;
  rank: number;
};

export type WebSearchResponse = {
  query: string;
  provider: string;
  results: WebSearchResult[];
};

export type WebSearchResultApiResponse = {
  source_id: string;
  title: string;
  url: string;
  source_name: string | null;
  snippet: string;
  accessed_at: string;
  rank: number;
};

export type WebSearchApiResponse = {
  query: string;
  provider: string;
  results: WebSearchResultApiResponse[];
};
