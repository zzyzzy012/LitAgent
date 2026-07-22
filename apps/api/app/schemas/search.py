from pydantic import BaseModel, Field


class WebSearchConfigRequest(BaseModel):
    """问答流程中的联网搜索配置。"""

    enabled: bool = False
    config_id: str | None = Field(default=None, max_length=36)
    query: str | None = Field(default=None, max_length=400)
    # 搜索结果数量和第三方服务超时时间。
    count: int = Field(default=5, ge=1, le=10)
    timeout_seconds: int = Field(default=20, ge=5, le=60)


class WebSearchRequest(BaseModel):
    """独立联网搜索请求。"""

    query: str = Field(min_length=2, max_length=400)
    config_id: str | None = Field(default=None, max_length=36)
    count: int = Field(default=5, ge=1, le=10)
    timeout_seconds: int = Field(default=20, ge=5, le=60)


class WebSearchResultResponse(BaseModel):
    """单条联网搜索结果，进入回答前仍需用户复核 URL。"""

    source_id: str
    title: str
    url: str
    source_name: str | None
    # 搜索摘要不是可靠论文结论，只作为补充来源线索。
    snippet: str
    accessed_at: str
    rank: int


class WebSearchResponse(BaseModel):
    """联网搜索响应。"""

    query: str
    provider: str
    results: list[WebSearchResultResponse]
