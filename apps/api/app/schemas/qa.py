from pydantic import BaseModel, Field, field_validator

from app.schemas.search import WebSearchConfigRequest


class ChatProviderConfigRequest(BaseModel):
    config_id: str | None = Field(default=None, max_length=36)


class LiteratureAnswerRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    paper_ids: list[str] | None = None
    top_k: int = Field(default=8, ge=1, le=20)
    embedding_config_id: str | None = Field(default=None, max_length=36)
    chat_config_id: str | None = Field(default=None, max_length=36)
    web_search_config: WebSearchConfigRequest | None = None

    @field_validator("question", mode="before")
    @classmethod
    def strip_question(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value


class AnswerSourceResponse(BaseModel):
    source_id: str
    source_type: str
    paper_id: str | None = None
    chunk_id: str | None = None
    chunk_index: int | None = None
    section_title: str | None = None
    source_page_start: int | None = None
    source_page_end: int | None = None
    parse_quality: str | None = None
    score: float
    snippet: str
    title: str | None = None
    url: str | None = None
    source_name: str | None = None
    accessed_at: str | None = None
    rank: int | None = None


class EvidenceMapItemResponse(BaseModel):
    claim: str
    source_type: str
    source_ids: list[str]
    confidence: str
    note: str | None = None


class AnswerRetrievalMetadataResponse(BaseModel):
    embedding_model: str
    embedding_dimension: int
    model_provider: str
    top_k: int
    result_count: int
    web_search_enabled: bool
    web_search_provider: str | None = None
    web_search_query: str | None = None
    web_search_result_count: int = 0


class LiteratureAnswerResponse(BaseModel):
    question: str
    answer: str
    sources: list[AnswerSourceResponse]
    evidence_map: list[EvidenceMapItemResponse]
    limitations: list[str]
    retrieval: AnswerRetrievalMetadataResponse
