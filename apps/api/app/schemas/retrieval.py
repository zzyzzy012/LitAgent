from pydantic import BaseModel, Field


class EmbeddingProviderConfigRequest(BaseModel):
    config_id: str | None = Field(default=None, max_length=36)


class PaperEmbeddingBuildRequest(BaseModel):
    config_id: str | None = Field(default=None, max_length=36)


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
    config_id: str | None = Field(default=None, max_length=36)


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
