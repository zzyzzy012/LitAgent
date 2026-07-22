import { apiBaseUrl } from "@/lib/apiClient";
import type {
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

// 向量入库接口只触发后端 embedding 流程，前端不接触 API Key、向量值或数据库细节。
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
      config_id: request.configId ?? null,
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

// 检索接口返回的结果必须包含 chunk 和页码等来源信息，前端不能只展示纯文本片段。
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
      config_id: request.configId ?? null,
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

// 检索结果映射保留模型、维度和分数，便于用户判断结果来自哪套 embedding 配置。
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
