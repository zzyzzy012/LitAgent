export type Paper = {
  id: string;
  originalFilename: string;
  storedFilename: string;
  storageKey: string;
  mimeType: string;
  fileExtension: string;
  sizeBytes: number;
  sha256: string;
  uploadStatus: string;
  parseStatus: string;
  parseQuality: string | null;
  parsedStorageKey: string | null;
  sectionCount: number;
  chunkCount: number;
  parseErrorCode: string | null;
  parseErrorMessage: string | null;
  parsedAt: string | null;
  title: string | null;
  authors: string[] | null;
  publishedYear: number | null;
  createdAt: string;
  updatedAt: string;
  latestIngestJob: PaperIngestJob | null;
};

export type PaperIngestStatus = "queued" | "running" | "succeeded" | "failed" | "canceled";

export type PaperIngestStage = "queued" | "parsing" | "chunking" | "embedding" | "completed";

export type PaperIngestJob = {
  id: string;
  paperId: string;
  status: PaperIngestStatus;
  stage: PaperIngestStage;
  attemptCount: number;
  maxAttempts: number;
  errorCode: string | null;
  errorMessage: string | null;
  embeddingConfigId: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  lockedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PaperListResponse = {
  papers: Paper[];
};

export type PaperUploadFailure = {
  filename: string;
  code: string;
  message: string;
};

export type PaperBatchUploadResponse = {
  papers: Paper[];
  failures: PaperUploadFailure[];
};

export type PaperDeleteResponse = {
  paperId: string;
  deleted: boolean;
};

export type PaperApiResponse = {
  id: string;
  original_filename: string;
  stored_filename: string;
  storage_key: string;
  mime_type: string;
  file_extension: string;
  size_bytes: number;
  sha256: string;
  upload_status: string;
  parse_status: string;
  parse_quality: string | null;
  parsed_storage_key: string | null;
  section_count: number;
  chunk_count: number;
  parse_error_code: string | null;
  parse_error_message: string | null;
  parsed_at: string | null;
  title: string | null;
  authors: string[] | null;
  published_year: number | null;
  created_at: string;
  updated_at: string;
  latest_ingest_job: PaperIngestJobApiResponse | null;
};

export type PaperIngestJobApiResponse = {
  id: string;
  paper_id: string;
  status: PaperIngestStatus;
  stage: PaperIngestStage;
  attempt_count: number;
  max_attempts: number;
  error_code: string | null;
  error_message: string | null;
  embedding_config_id: string | null;
  started_at: string | null;
  finished_at: string | null;
  locked_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PaperIngestJobListApiResponse = {
  jobs: PaperIngestJobApiResponse[];
};

export type PaperIngestJobListResponse = {
  jobs: PaperIngestJob[];
};

export type PaperListApiResponse = {
  papers: PaperApiResponse[];
};

export type PaperUploadFailureApiResponse = {
  filename: string;
  code: string;
  message: string;
};

export type PaperBatchUploadApiResponse = {
  papers: PaperApiResponse[];
  failures: PaperUploadFailureApiResponse[];
};

export type PaperDeleteApiResponse = {
  paper_id: string;
  deleted: boolean;
};

export type PaperParseResponse = {
  paper: Paper;
};

export type PaperParseApiResponse = {
  paper: PaperApiResponse;
};

export type PaperSection = {
  id: string;
  paperId: string;
  sectionIndex: number;
  title: string;
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
};

export type PaperChunkPreview = {
  id: string;
  paperId: string;
  sectionId: string | null;
  chunkIndex: number;
  sectionTitle: string | null;
  chunkText: string;
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
  parseQuality: string;
};

export type PaperChunk = PaperChunkPreview & {
  createdAt: string;
  updatedAt: string;
};

export type PaperParseResult = {
  paper: Paper;
  sections: PaperSection[];
  chunks: PaperChunkPreview[];
  chunkPreviewLimit: number;
};

export type PaperChunkListResponse = {
  paper: Paper;
  chunks: PaperChunk[];
  total: number;
  limit: number;
  offset: number;
};

export type PaperChunkBuildResponse = {
  paper: Paper;
  chunks: PaperChunk[];
  total: number;
};

export type PaperSectionApiResponse = {
  id: string;
  paper_id: string;
  section_index: number;
  title: string;
  source_page_start: number | null;
  source_page_end: number | null;
};

export type PaperChunkPreviewApiResponse = {
  id: string;
  paper_id: string;
  section_id: string | null;
  chunk_index: number;
  section_title: string | null;
  chunk_text: string;
  source_page_start: number | null;
  source_page_end: number | null;
  parse_quality: string;
};

export type PaperChunkApiResponse = PaperChunkPreviewApiResponse & {
  created_at: string;
  updated_at: string;
};

export type PaperParseResultApiResponse = {
  paper: PaperApiResponse;
  sections: PaperSectionApiResponse[];
  chunks: PaperChunkPreviewApiResponse[];
  chunk_preview_limit: number;
};

export type PaperChunkListApiResponse = {
  paper: PaperApiResponse;
  chunks: PaperChunkApiResponse[];
  total: number;
  limit: number;
  offset: number;
};

export type PaperChunkBuildApiResponse = {
  paper: PaperApiResponse;
  chunks: PaperChunkApiResponse[];
  total: number;
};
