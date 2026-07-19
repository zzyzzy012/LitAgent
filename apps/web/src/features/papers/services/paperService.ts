import { apiBaseUrl } from "@/lib/apiClient";
import type {
  Paper,
  PaperApiResponse,
  PaperChunkPreviewApiResponse,
  PaperBatchUploadApiResponse,
  PaperBatchUploadResponse,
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
