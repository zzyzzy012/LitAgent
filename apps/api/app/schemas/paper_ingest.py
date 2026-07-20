from datetime import datetime

from pydantic import BaseModel, ConfigDict


class PaperIngestStartRequest(BaseModel):
    embedding_config_id: str | None = None


class PaperIngestJobResponse(BaseModel):
    id: str
    paper_id: str
    status: str
    stage: str
    attempt_count: int
    max_attempts: int
    error_code: str | None
    error_message: str | None
    embedding_config_id: str | None
    started_at: datetime | None
    finished_at: datetime | None
    locked_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PaperIngestJobListResponse(BaseModel):
    jobs: list[PaperIngestJobResponse]
