from pydantic import BaseModel, Field, field_validator

from app.schemas.search import WebSearchConfigRequest


class ChatProviderConfigRequest(BaseModel):
    """一次性问答可选 chat 配置。"""

    config_id: str | None = Field(default=None, max_length=36)


class LiteratureAnswerRequest(BaseModel):
    """一次性资料库问答请求，不写入会话历史。"""

    question: str = Field(min_length=2, max_length=1000)
    # 限定检索资料；为空时检索全局资料库。
    paper_ids: list[str] | None = None
    # 本轮本地文献检索数量。
    top_k: int = Field(default=8, ge=1, le=20)
    # 指定模型配置；为空时使用默认配置。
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
    """回答来源，可能是上传文献 chunk 或联网搜索结果。"""

    source_id: str
    # uploaded_paper 使用 paper/chunk/page 字段，web_search 使用 URL 和 rank。
    source_type: str
    paper_id: str | None = None
    chunk_id: str | None = None
    chunk_index: int | None = None
    section_title: str | None = None
    # 上传文献来源的 PDF 页码范围。
    source_page_start: int | None = None
    source_page_end: int | None = None
    parse_quality: str | None = None
    # 检索相关性或搜索排序折算分数，不代表事实可信度。
    score: float
    # 进入 prompt 和前端展示的截断来源文本。
    snippet: str
    title: str | None = None
    url: str | None = None
    source_name: str | None = None
    accessed_at: str | None = None
    rank: int | None = None


class EvidenceMapItemResponse(BaseModel):
    """回答中关键观点和来源 ID 的绑定关系。"""

    claim: str
    # model_summary 只能表示归纳，不应被当成外部事实来源。
    source_type: str
    source_ids: list[str]
    confidence: str
    note: str | None = None


class AnswerRetrievalMetadataResponse(BaseModel):
    """本轮回答的检索和联网搜索元数据。"""

    embedding_model: str
    embedding_dimension: int
    model_provider: str
    top_k: int
    result_count: int
    web_search_enabled: bool
    # 实际发送给搜索 API 的 query；关闭联网搜索时为空。
    web_search_provider: str | None = None
    web_search_query: str | None = None
    web_search_result_count: int = 0


class LiteratureAnswerResponse(BaseModel):
    """资料库问答响应，包含答案、来源、证据映射和限制说明。"""

    question: str
    answer: str
    sources: list[AnswerSourceResponse]
    evidence_map: list[EvidenceMapItemResponse]
    limitations: list[str]
    retrieval: AnswerRetrievalMetadataResponse
