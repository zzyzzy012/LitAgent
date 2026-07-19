import { apiBaseUrl } from "@/lib/apiClient";
import type {
  EmbeddingProviderConfig,
  EmbeddingProviderConfigApiRequest,
  PaperEmbeddingBuildApiResponse,
  PaperEmbeddingBuildRequest,
  PaperEmbeddingBuildResponse,
  RetrievedChunkApiResponse,
  RetrievalQueryApiResponse,
  RetrievalQueryRequest,
  RetrievalQueryResponse,
} from "../types/retrieval";

type ApiErrorPayload = {
  detail?: {
    code?: string;
    message?: string;
  };
};

export async function buildPaperEmbeddings(
  paperId: string,
  request: PaperEmbeddingBuildRequest,
): Promise<PaperEmbeddingBuildResponse> {
  const response = await fetch(`${apiBaseUrl}/api/papers/${paperId}/embeddings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      provider_config: mapProviderConfig(request.providerConfig),
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "文献向量入库失败");
  }

  const payload = (await response.json()) as PaperEmbeddingBuildApiResponse;
  return {
    paperId: payload.paper_id,
    embeddedCount: payload.embedded_count,
    skippedCount: payload.skipped_count,
    embeddingModel: payload.embedding_model,
    embeddingDimension: payload.embedding_dimension,
    modelProvider: payload.model_provider,
  };
}

export async function queryRetrieval(request: RetrievalQueryRequest): Promise<RetrievalQueryResponse> {
  const response = await fetch(`${apiBaseUrl}/api/retrieval/query`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: request.query,
      paper_ids: request.paperIds ?? null,
      top_k: request.topK ?? 8,
      provider_config: mapProviderConfig(request.providerConfig),
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "文献检索失败");
  }

  const payload = (await response.json()) as RetrievalQueryApiResponse;
  return {
    query: payload.query,
    results: payload.results.map(mapRetrievedChunk),
    embeddingModel: payload.embedding_model,
    embeddingDimension: payload.embedding_dimension,
    modelProvider: payload.model_provider,
  };
}

function mapProviderConfig(config: EmbeddingProviderConfig): EmbeddingProviderConfigApiRequest {
  return {
    provider: config.provider,
    model: config.model,
    api_key: config.apiKey?.trim() ? config.apiKey.trim() : null,
    base_url: config.baseUrl?.trim() ? config.baseUrl.trim() : null,
    dimension: config.dimension,
    timeout_seconds: config.timeoutSeconds,
  };
}

function mapRetrievedChunk(chunk: RetrievedChunkApiResponse) {
  return {
    paperId: chunk.paper_id,
    chunkId: chunk.chunk_id,
    chunkIndex: chunk.chunk_index,
    chunkText: chunk.chunk_text,
    sectionTitle: chunk.section_title,
    sourcePageStart: chunk.source_page_start,
    sourcePageEnd: chunk.source_page_end,
    parseQuality: chunk.parse_quality,
    score: chunk.score,
    embeddingModel: chunk.embedding_model,
    embeddingDimension: chunk.embedding_dimension,
    modelProvider: chunk.model_provider,
  };
}
