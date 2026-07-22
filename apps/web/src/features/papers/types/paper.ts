/** 资料库中的单个上传文件，包含上传元信息、解析状态和最新处理任务。 */
export type Paper = {
  id: string;
  originalFilename: string;
  /** 服务端保存时使用的规范化文件名，不直接等于用户上传文件名。 */
  storedFilename: string;
  /** 服务端相对存储 key，前端不能拿到本地绝对路径。 */
  storageKey: string;
  /** 上传时识别到的 MIME 类型和扩展名，用于判断当前是否支持自动处理。 */
  mimeType: string;
  fileExtension: string;
  /** 文件大小和哈希，用于展示、去重或后续校验。 */
  sizeBytes: number;
  sha256: string;
  /** 上传状态，目前主要标记是否已成功保存元信息。 */
  uploadStatus: string;
  /** PDF 解析状态，控制资料能否进入切分、向量入库和问答。 */
  parseStatus: string;
  /** 解析质量粗粒度标记，低质量资料在问答时需要人工复核。 */
  parseQuality: string | null;
  /** 解析后的 Markdown 相对存储 key。 */
  parsedStorageKey: string | null;
  /** 解析得到的章节数量和 RAG chunk 数量。 */
  sectionCount: number;
  chunkCount: number;
  /** 解析失败时后端返回的稳定错误码和用户可读信息。 */
  parseErrorCode: string | null;
  parseErrorMessage: string | null;
  parsedAt: string | null;
  title: string | null;
  authors: string[] | null;
  publishedYear: number | null;
  createdAt: string;
  updatedAt: string;
  /** 最新 ingest job，用于列表页展示解析、切分、向量入库阶段。 */
  latestIngestJob: PaperIngestJob | null;
};

export type PaperIngestStatus = "queued" | "running" | "succeeded" | "failed" | "canceled";

export type PaperIngestStage = "queued" | "parsing" | "chunking" | "embedding" | "completed";

/** 后端资料处理队列任务，串联 PDF 解析、切分和 embedding 入库。 */
export type PaperIngestJob = {
  id: string;
  paperId: string;
  status: PaperIngestStatus;
  /** 当前处理阶段，比 status 更细，用于前端进度提示。 */
  stage: PaperIngestStage;
  /** 当前尝试次数和最大重试次数。 */
  attemptCount: number;
  maxAttempts: number;
  /** 失败时的稳定错误码和用户可读错误。 */
  errorCode: string | null;
  errorMessage: string | null;
  /** 本任务指定的 embedding 配置；为空时使用后端默认配置。 */
  embeddingConfigId: string | null;
  /** worker 锁定和执行时间，用于恢复超时 running 任务。 */
  startedAt: string | null;
  finishedAt: string | null;
  lockedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PaperListResponse = {
  papers: Paper[];
};

/** 批量上传中单个失败文件的错误。 */
export type PaperUploadFailure = {
  filename: string;
  code: string;
  message: string;
};

/** 批量上传响应，允许部分成功、部分失败。 */
export type PaperBatchUploadResponse = {
  papers: Paper[];
  failures: PaperUploadFailure[];
};

export type PaperDeleteResponse = {
  paperId: string;
  deleted: boolean;
};

/** 后端资料响应原始结构，service 层会转换为 Paper。 */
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

/** 后端 ingest job 原始结构。 */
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

/** 解析出的章节，用于给 chunk 和引用来源提供章节边界。 */
export type PaperSection = {
  id: string;
  paperId: string;
  /** 章节在解析结果中的顺序。 */
  sectionIndex: number;
  title: string;
  /** 章节覆盖的原始 PDF 页码范围。 */
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
};

/** chunk 预览模型，保留 RAG 来源追踪需要的最小字段。 */
export type PaperChunkPreview = {
  id: string;
  paperId: string;
  /** chunk 对应章节；章节识别失败时可能为空。 */
  sectionId: string | null;
  /** chunk 在整篇资料中的顺序。 */
  chunkIndex: number;
  sectionTitle: string | null;
  /** 实际进入 RAG 检索的文本片段。 */
  chunkText: string;
  /** chunk 覆盖的原始 PDF 页码范围。 */
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
  /** chunk 级解析质量。 */
  parseQuality: string;
};

export type PaperChunk = PaperChunkPreview & {
  createdAt: string;
  updatedAt: string;
};

/** 解析结果页面使用的组合模型，chunks 只返回预览数量。 */
export type PaperParseResult = {
  paper: Paper;
  sections: PaperSection[];
  chunks: PaperChunkPreview[];
  /** 后端限制的预览 chunk 数，避免一次返回整篇资料。 */
  chunkPreviewLimit: number;
};

/** 分页查看 chunk 的响应。 */
export type PaperChunkListResponse = {
  paper: Paper;
  chunks: PaperChunk[];
  /** 当前分页信息。 */
  total: number;
  limit: number;
  offset: number;
};

/** 重建 chunk 后的响应。 */
export type PaperChunkBuildResponse = {
  paper: Paper;
  chunks: PaperChunk[];
  total: number;
};

/** 后端章节原始结构。 */
export type PaperSectionApiResponse = {
  id: string;
  paper_id: string;
  section_index: number;
  title: string;
  source_page_start: number | null;
  source_page_end: number | null;
};

/** 后端 chunk 预览原始结构。 */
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

/** 后端解析结果原始结构。 */
export type PaperParseResultApiResponse = {
  paper: PaperApiResponse;
  sections: PaperSectionApiResponse[];
  chunks: PaperChunkPreviewApiResponse[];
  chunk_preview_limit: number;
};

/** 后端 chunk 分页响应原始结构。 */
export type PaperChunkListApiResponse = {
  paper: PaperApiResponse;
  chunks: PaperChunkApiResponse[];
  total: number;
  limit: number;
  offset: number;
};

/** 后端重建 chunk 响应原始结构。 */
export type PaperChunkBuildApiResponse = {
  paper: PaperApiResponse;
  chunks: PaperChunkApiResponse[];
  total: number;
};
