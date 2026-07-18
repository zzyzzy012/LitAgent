from datetime import datetime

from pydantic import BaseModel, ConfigDict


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
    title: str | None
    authors: list[str] | None
    published_year: int | None
    created_at: datetime
    updated_at: datetime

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
