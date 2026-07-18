import { apiBaseUrl } from "@/lib/apiClient";
import type {
  Paper,
  PaperApiResponse,
  PaperBatchUploadApiResponse,
  PaperBatchUploadResponse,
  PaperListApiResponse,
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
    title: paper.title,
    authors: paper.authors,
    publishedYear: paper.published_year,
    createdAt: paper.created_at,
    updatedAt: paper.updated_at,
  };
}
