from datetime import datetime

from pydantic import BaseModel, ConfigDict


class PaperIngestStartRequest(BaseModel):
    """创建资料处理任务的请求。"""

    # 指定 embedding 配置；为空时由后端解析默认配置。
    embedding_config_id: str | None = None


class PaperIngestJobResponse(BaseModel):
    """资料处理任务响应，描述解析、切分和向量入库进度。"""

    id: str
    paper_id: str
    # status 表示任务整体状态，stage 表示当前处理阶段。
    status: str
    stage: str
    # 重试次数用于 worker 恢复和失败诊断。
    attempt_count: int
    max_attempts: int
    error_code: str | None
    error_message: str | None
    # 本任务使用的 embedding 配置快照。
    embedding_config_id: str | None
    # started/finished/locked 用于观察 worker 是否卡住。
    started_at: datetime | None
    finished_at: datetime | None
    locked_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PaperIngestJobListResponse(BaseModel):
    jobs: list[PaperIngestJobResponse]
