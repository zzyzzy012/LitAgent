import { apiBaseUrl } from "@/lib/apiClient";
import type {
  Paper,
  PaperApiResponse,
  PaperChunkApiResponse,
  PaperChunkBuildApiResponse,
  PaperChunkBuildResponse,
  PaperChunkListApiResponse,
  PaperChunkListResponse,
  PaperChunkPreviewApiResponse,
  PaperBatchUploadApiResponse,
  PaperBatchUploadResponse,
  PaperDeleteApiResponse,
  PaperDeleteResponse,
  PaperIngestJob,
  PaperIngestJobApiResponse,
  PaperIngestJobListApiResponse,
  PaperIngestJobListResponse,
  PaperListApiResponse,
  PaperParseApiResponse,
  PaperParseResponse,
  PaperParseResult,
  PaperParseResultApiResponse,
  PaperSectionApiResponse,
} from "../types/paper";

type ApiErrorPayload = {
  detail?: {
    code?: string;
    message?: string;
  };
};

/**
 * 资料 service 是前端访问上传、解析、切分、ingest 任务的唯一入口。
 * 这里统一转换字段命名，避免页面组件直接依赖后端 snake_case 响应。
 */
export async function listPapers(): Promise<Paper[]> {
  const response = await fetch(`${apiBaseUrl}/api/papers`, {
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "资料列表加载失败");
  }

  const payload = (await response.json()) as PaperListApiResponse;
  return payload.papers.map(mapPaper);
}

// 上传接口使用 multipart/form-data，文件内容不会进入前端 JSON，也不会在前端做解析。
export async function uploadPapers(files: File[]): Promise<PaperBatchUploadResponse> {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append("files", file);
  });

  const response = await fetch(`${apiBaseUrl}/api/papers`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "资料上传失败");
  }

  const payload = (await response.json()) as PaperBatchUploadApiResponse;
  return {
    papers: payload.papers.map(mapPaper),
    failures: payload.failures,
  };
}

export async function parsePaper(paperId: string): Promise<PaperParseResponse> {
  const response = await fetch(`${apiBaseUrl}/api/papers/${paperId}/parse`, {
    method: "POST",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "资料解析失败");
  }

  const payload = (await response.json()) as PaperParseApiResponse;
  return {
    paper: mapPaper(payload.paper),
  };
}

export async function getPaperParseResult(paperId: string): Promise<PaperParseResult> {
  const response = await fetch(`${apiBaseUrl}/api/papers/${paperId}/parse-result`, {
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "解析结果加载失败");
  }

  const payload = (await response.json()) as PaperParseResultApiResponse;
  return {
    paper: mapPaper(payload.paper),
    sections: payload.sections.map(mapSection),
    chunks: payload.chunks.map(mapChunkPreview),
    chunkPreviewLimit: payload.chunk_preview_limit,
  };
}

export async function buildPaperChunks(paperId: string): Promise<PaperChunkBuildResponse> {
  const response = await fetch(`${apiBaseUrl}/api/papers/${paperId}/chunks`, {
    method: "POST",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "文档切分失败");
  }

  const payload = (await response.json()) as PaperChunkBuildApiResponse;
  return {
    paper: mapPaper(payload.paper),
    chunks: payload.chunks.map(mapChunk),
    total: payload.total,
  };
}

export async function getPaperChunks(paperId: string): Promise<PaperChunkListResponse> {
  const response = await fetch(`${apiBaseUrl}/api/papers/${paperId}/chunks?limit=30&offset=0`, {
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "文档片段加载失败");
  }

  const payload = (await response.json()) as PaperChunkListApiResponse;
  return {
    paper: mapPaper(payload.paper),
    chunks: payload.chunks.map(mapChunk),
    total: payload.total,
    limit: payload.limit,
    offset: payload.offset,
  };
}

// 删除资料属于高风险用户操作；前端组件负责确认，这里只封装后端删除接口和返回结果转换。
export async function deletePaper(paperId: string): Promise<PaperDeleteResponse> {
  const response = await fetch(`${apiBaseUrl}/api/papers/${paperId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "资料删除失败");
  }

  const payload = (await response.json()) as PaperDeleteApiResponse;
  return {
    paperId: payload.paper_id,
    deleted: payload.deleted,
  };
}

// ingest 任务会串联解析、切分和向量入库；当前不指定 embedding_config_id 时由后端选择默认配置。
export async function startPaperIngest(paperId: string): Promise<PaperIngestJob> {
  const response = await fetch(`${apiBaseUrl}/api/papers/${paperId}/ingest`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      embedding_config_id: null,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "资料处理任务创建失败");
  }

  const payload = (await response.json()) as PaperIngestJobApiResponse;
  return mapPaperIngestJob(payload);
}

export async function listPaperIngestJobs(status?: string): Promise<PaperIngestJobListResponse> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  const response = await fetch(`${apiBaseUrl}/api/papers/ingest-jobs${query}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail?.message ?? "资料处理任务加载失败");
  }

  const payload = (await response.json()) as PaperIngestJobListApiResponse;
  return {
    jobs: payload.jobs.map(mapPaperIngestJob),
  };
}

// Paper 映射保留 storage_key、解析质量、分片数量和最新任务状态，页面状态展示都依赖这些字段。
function mapPaper(paper: PaperApiResponse): Paper {
  return {
    id: paper.id,
    originalFilename: paper.original_filename,
    storedFilename: paper.stored_filename,
    storageKey: paper.storage_key,
    mimeType: paper.mime_type,
    fileExtension: paper.file_extension,
    sizeBytes: paper.size_bytes,
    sha256: paper.sha256,
    uploadStatus: paper.upload_status,
    parseStatus: paper.parse_status,
    parseQuality: paper.parse_quality,
    parsedStorageKey: paper.parsed_storage_key,
    sectionCount: paper.section_count,
    chunkCount: paper.chunk_count,
    parseErrorCode: paper.parse_error_code,
    parseErrorMessage: paper.parse_error_message,
    parsedAt: paper.parsed_at,
    title: paper.title,
    authors: paper.authors,
    publishedYear: paper.published_year,
    createdAt: paper.created_at,
    updatedAt: paper.updated_at,
    latestIngestJob: paper.latest_ingest_job ? mapPaperIngestJob(paper.latest_ingest_job) : null,
  };
}

// ingest job 映射保留 stage、attempt 和错误字段，用于轮询过程中展示当前处理阶段和失败原因。
function mapPaperIngestJob(job: PaperIngestJobApiResponse): PaperIngestJob {
  return {
    id: job.id,
    paperId: job.paper_id,
    status: job.status,
    stage: job.stage,
    attemptCount: job.attempt_count,
    maxAttempts: job.max_attempts,
    errorCode: job.error_code,
    errorMessage: job.error_message,
    embeddingConfigId: job.embedding_config_id,
    startedAt: job.started_at,
    finishedAt: job.finished_at,
    lockedAt: job.locked_at,
    createdAt: job.created_at,
    updatedAt: job.updated_at,
  };
}

function mapSection(section: PaperSectionApiResponse) {
  return {
    id: section.id,
    paperId: section.paper_id,
    sectionIndex: section.section_index,
    title: section.title,
    sourcePageStart: section.source_page_start,
    sourcePageEnd: section.source_page_end,
  };
}

// chunk 映射必须保留页码、章节和解析质量，这是后续 RAG 来源追踪的最小前端信息。
function mapChunkPreview(chunk: PaperChunkPreviewApiResponse) {
  return {
    id: chunk.id,
    paperId: chunk.paper_id,
    sectionId: chunk.section_id,
    chunkIndex: chunk.chunk_index,
    sectionTitle: chunk.section_title,
    chunkText: chunk.chunk_text,
    sourcePageStart: chunk.source_page_start,
    sourcePageEnd: chunk.source_page_end,
    parseQuality: chunk.parse_quality,
  };
}

function mapChunk(chunk: PaperChunkApiResponse) {
  return {
    ...mapChunkPreview(chunk),
    createdAt: chunk.created_at,
    updatedAt: chunk.updated_at,
  };
}
