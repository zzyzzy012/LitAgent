from pydantic import BaseModel, Field


class WebSearchConfigRequest(BaseModel):
    enabled: bool = False
    config_id: str | None = Field(default=None, max_length=36)
    query: str | None = Field(default=None, max_length=400)
    count: int = Field(default=5, ge=1, le=10)
    timeout_seconds: int = Field(default=20, ge=5, le=60)


class WebSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=400)
    config_id: str | None = Field(default=None, max_length=36)
    count: int = Field(default=5, ge=1, le=10)
    timeout_seconds: int = Field(default=20, ge=5, le=60)


class WebSearchResultResponse(BaseModel):
    source_id: str
    title: str
    url: str
    source_name: str | None
    snippet: str
    accessed_at: str
    rank: int


class WebSearchResponse(BaseModel):
    query: str
    provider: str
    results: list[WebSearchResultResponse]
