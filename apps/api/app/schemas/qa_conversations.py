from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.qa import AnswerRetrievalMetadataResponse, AnswerSourceResponse, EvidenceMapItemResponse


class CreateQaConversationRequest(BaseModel):
    """创建首页问答会话。"""

    title: str | None = Field(default=None, max_length=200)


class UpdateQaConversationRequest(BaseModel):
    """重命名首页问答会话。"""

    title: str = Field(min_length=1, max_length=200)

    @field_validator("title", mode="before")
    @classmethod
    def strip_title(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value


class QaConversationSummaryResponse(BaseModel):
    """会话列表使用的摘要模型。"""

    id: str
    title: str
    status: str
    # 最近消息时间用于侧栏排序和展示。
    last_message_at: datetime | None
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class QaConversationListResponse(BaseModel):
    conversations: list[QaConversationSummaryResponse]


class QaConversationCreateResponse(BaseModel):
    conversation: QaConversationSummaryResponse


class QaConversationUpdateResponse(BaseModel):
    conversation: QaConversationSummaryResponse


class QaConversationDeleteResponse(BaseModel):
    conversation_id: str
    deleted: bool


class CreateQaMessageRequest(BaseModel):
    """在会话中创建一轮问答。"""

    question: str = Field(min_length=2, max_length=1000)
    # 限定检索资料；为空时检索全局资料库。
    paper_ids: list[str] | None = None
    top_k: int = Field(default=8, ge=1, le=20)
    embedding_config_id: str | None = Field(default=None, max_length=36)
    chat_config_id: str | None = Field(default=None, max_length=36)
    web_search_enabled: bool = False
    # 联网搜索开启时 query 固定为 question，只允许选择配置、数量和超时。
    web_search_config_id: str | None = Field(default=None, max_length=36)
    web_search_count: int = Field(default=5, ge=1, le=10)
    web_search_timeout_seconds: int = Field(default=20, ge=5, le=60)

    @field_validator("question", mode="before")
    @classmethod
    def strip_question(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value


class QaMessageResponse(BaseModel):
    """会话消息响应，助手消息会携带来源和 evidence map 快照。"""

    id: str
    conversation_id: str
    role: str
    content: str
    status: str
    # 搜索配置和模型配置是该消息生成时的快照。
    web_search_enabled: bool
    web_search_query: str | None
    top_k: int | None
    embedding_config_id: str | None
    chat_config_id: str | None
    retrieval: AnswerRetrievalMetadataResponse | None
    # 证据不足、低质量解析和联网摘要风险提示。
    limitations: list[str]
    error_code: str | None
    error_message: str | None
    sources: list[AnswerSourceResponse]
    evidence_map: list[EvidenceMapItemResponse]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class QaConversationDetailResponse(BaseModel):
    conversation: QaConversationSummaryResponse
    messages: list[QaMessageResponse]


class QaConversationMessageCreateResponse(BaseModel):
    conversation: QaConversationSummaryResponse
    messages: list[QaMessageResponse]
