from pydantic import BaseModel, Field

from app.schemas.retrieval import EmbeddingProviderConfigRequest


class ChatProviderConfigRequest(BaseModel):
    provider: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=120)
    api_key: str | None = Field(default=None, max_length=500)
    base_url: str | None = Field(default=None, max_length=300)
    timeout_seconds: int = Field(default=60, ge=5, le=180)


class LiteratureAnswerRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    paper_ids: list[str] | None = None
    top_k: int = Field(default=8, ge=1, le=20)
    embedding_provider_config: EmbeddingProviderConfigRequest
    chat_provider_config: ChatProviderConfigRequest


class AnswerSourceResponse(BaseModel):
    source_id: str
    paper_id: str
    chunk_id: str
    chunk_index: int
    section_title: str | None
    source_page_start: int | None
    source_page_end: int | None
    parse_quality: str
    score: float
    snippet: str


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


class LiteratureAnswerResponse(BaseModel):
    question: str
    answer: str
    sources: list[AnswerSourceResponse]
    evidence_map: list[EvidenceMapItemResponse]
    limitations: list[str]
    retrieval: AnswerRetrievalMetadataResponse
