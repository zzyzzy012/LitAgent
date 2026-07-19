from pydantic import BaseModel, Field


class EmbeddingProviderConfigRequest(BaseModel):
    provider: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=120)
    api_key: str | None = Field(default=None, max_length=500)
    base_url: str | None = Field(default=None, max_length=300)
    dimension: int = Field(default=768, ge=1, le=4096)
    timeout_seconds: int = Field(default=30, ge=5, le=120)


class PaperEmbeddingBuildRequest(BaseModel):
    provider_config: EmbeddingProviderConfigRequest


class PaperEmbeddingBuildResponse(BaseModel):
    paper_id: str
    embedded_count: int
    skipped_count: int
    embedding_model: str
    embedding_dimension: int
    model_provider: str


class RetrievalQueryRequest(BaseModel):
    query: str = Field(min_length=2, max_length=1000)
    paper_ids: list[str] | None = None
    top_k: int = Field(default=8, ge=1, le=20)
    provider_config: EmbeddingProviderConfigRequest


class RetrievedChunkResponse(BaseModel):
    paper_id: str
    chunk_id: str
    chunk_index: int
    chunk_text: str
    section_title: str | None
    source_page_start: int | None
    source_page_end: int | None
    parse_quality: str
    score: float
    embedding_model: str
    embedding_dimension: int
    model_provider: str


class RetrievalQueryResponse(BaseModel):
    query: str
    results: list[RetrievedChunkResponse]
    embedding_model: str
    embedding_dimension: int
    model_provider: str
