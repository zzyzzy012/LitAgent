from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.paper_ingest import PaperIngestJobResponse


class PaperResponse(BaseModel):
    id: str
    original_filename: str
    stored_filename: str
    storage_key: str
    mime_type: str
    file_extension: str
    size_bytes: int
    sha256: str
    upload_status: str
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
    filename: str
    code: str
    message: str


class PaperBatchUploadResponse(BaseModel):
    papers: list[PaperResponse]
    failures: list[PaperUploadFailure]


class PaperDeleteResponse(BaseModel):
    paper_id: str
    deleted: bool


class PaperParseResponse(BaseModel):
    paper: PaperResponse


class PaperSectionResponse(BaseModel):
    id: str
    paper_id: str
    section_index: int
    title: str
    source_page_start: int | None
    source_page_end: int | None

    model_config = ConfigDict(from_attributes=True)


class PaperChunkPreviewResponse(BaseModel):
    id: str
    paper_id: str
    section_id: str | None
    chunk_index: int
    section_title: str | None
    chunk_text: str
    source_page_start: int | None
    source_page_end: int | None
    parse_quality: str

    model_config = ConfigDict(from_attributes=True)


class PaperChunkResponse(PaperChunkPreviewResponse):
    created_at: datetime
    updated_at: datetime


class PaperParseResultResponse(BaseModel):
    paper: PaperResponse
    sections: list[PaperSectionResponse]
    chunks: list[PaperChunkPreviewResponse]
    chunk_preview_limit: int


class PaperChunkListResponse(BaseModel):
    paper: PaperResponse
    chunks: list[PaperChunkResponse]
    total: int
    limit: int
    offset: int


class PaperChunkBuildResponse(BaseModel):
    paper: PaperResponse
    chunks: list[PaperChunkResponse]
    total: int
