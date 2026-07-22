from pydantic import BaseModel, Field


class EmbeddingProviderConfigRequest(BaseModel):
    """指定 embedding 配置的通用请求片段。"""

    config_id: str | None = Field(default=None, max_length=36)


class PaperEmbeddingBuildRequest(BaseModel):
    """触发单篇资料向量入库。"""

    config_id: str | None = Field(default=None, max_length=36)


class PaperEmbeddingBuildResponse(BaseModel):
    """向量入库结果，不包含真实向量值。"""

    paper_id: str
    # 成功入库和跳过的 chunk 数。
    embedded_count: int
    skipped_count: int
    embedding_model: str
    embedding_dimension: int
    model_provider: str


class RetrievalQueryRequest(BaseModel):
    """本地资料库向量检索请求。"""

    query: str = Field(min_length=2, max_length=1000)
    # 限定检索资料；为空时检索全局资料库。
    paper_ids: list[str] | None = None
    top_k: int = Field(default=8, ge=1, le=20)
    config_id: str | None = Field(default=None, max_length=36)


class RetrievedChunkResponse(BaseModel):
    """检索命中的 chunk，必须保留来源定位字段。"""

    paper_id: str
    chunk_id: str
    chunk_index: int
    # 命中的原文片段和章节页码，用于回答来源复核。
    chunk_text: str
    section_title: str | None
    source_page_start: int | None
    source_page_end: int | None
    parse_quality: str
    # 相似度折算分数，只表示相关性。
    score: float
    embedding_model: str
    embedding_dimension: int
    model_provider: str


class RetrievalQueryResponse(BaseModel):
    """本地资料库检索响应。"""

    query: str
    results: list[RetrievedChunkResponse]
    embedding_model: str
    embedding_dimension: int
    model_provider: str
