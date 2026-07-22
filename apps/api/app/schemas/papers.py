from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.paper_ingest import PaperIngestJobResponse


class PaperResponse(BaseModel):
    """资料响应模型，面向前端展示上传、解析和最新处理任务状态。"""

    id: str
    original_filename: str
    # stored_filename/storage_key 是服务端存储定位字段，storage_key 只允许是相对路径。
    stored_filename: str
    storage_key: str
    # MIME 和扩展名决定资料是否能进入自动 PDF ingest。
    mime_type: str
    file_extension: str
    size_bytes: int
    sha256: str
    upload_status: str
    # 解析状态、质量和错误信息用于资料库列表展示和问答复核提示。
    parse_status: str
    parse_quality: str | None
    parsed_storage_key: str | None
    section_count: int
    chunk_count: int
    parse_error_code: str | None
    parse_error_message: str | None
    parsed_at: datetime | None
    title: str | None
    authors: list[str] | None
    published_year: int | None
    created_at: datetime
    updated_at: datetime
    latest_ingest_job: PaperIngestJobResponse | None = None

    model_config = ConfigDict(from_attributes=True)


class PaperListResponse(BaseModel):
    papers: list[PaperResponse]


class PaperUploadFailure(BaseModel):
    """批量上传中单个失败文件的错误信息。"""

    filename: str
    code: str
    message: str


class PaperBatchUploadResponse(BaseModel):
    """批量上传允许部分成功、部分失败。"""

    papers: list[PaperResponse]
    failures: list[PaperUploadFailure]


class PaperDeleteResponse(BaseModel):
    paper_id: str
    deleted: bool


class PaperParseResponse(BaseModel):
    paper: PaperResponse


class PaperSectionResponse(BaseModel):
    """PDF 章节边界响应，用于后续 chunk 和引用来源定位。"""

    id: str
    paper_id: str
    section_index: int
    title: str
    # 章节覆盖的 PDF 页码范围，允许为空表示启发式识别不到。
    source_page_start: int | None
    source_page_end: int | None

    model_config = ConfigDict(from_attributes=True)


class PaperChunkPreviewResponse(BaseModel):
    """chunk 预览响应，保留 RAG 来源追踪所需字段。"""

    id: str
    paper_id: str
    section_id: str | None
    chunk_index: int
    section_title: str | None
    # 实际参与 RAG 检索和 prompt 上下文的文本片段。
    chunk_text: str
    # chunk 覆盖页码和解析质量用于回答来源复核。
    source_page_start: int | None
    source_page_end: int | None
    parse_quality: str

    model_config = ConfigDict(from_attributes=True)


class PaperChunkResponse(PaperChunkPreviewResponse):
    created_at: datetime
    updated_at: datetime


class PaperParseResultResponse(BaseModel):
    """解析结果响应，只返回受限数量的 chunk 预览。"""

    paper: PaperResponse
    sections: list[PaperSectionResponse]
    chunks: list[PaperChunkPreviewResponse]
    # 后端限制的预览数量，避免一次响应返回整篇论文文本。
    chunk_preview_limit: int


class PaperChunkListResponse(BaseModel):
    """分页查看某篇资料的 chunk 列表。"""

    paper: PaperResponse
    chunks: list[PaperChunkResponse]
    total: int
    limit: int
    offset: int


class PaperChunkBuildResponse(BaseModel):
    """重新切分资料后的结果。"""

    paper: PaperResponse
    chunks: list[PaperChunkResponse]
    total: int
