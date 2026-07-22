from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import Paper, PaperIngestJob
from app.services.llm.model_provider_service import ModelProviderError
from app.services.models.provider_config_service import ProviderConfigError, resolve_embedding_provider_config
from app.services.papers.paper_parse_service import PaperParseError, parse_paper
from app.services.papers.paper_upload_service import PaperUploadError, get_paper
from app.services.rag.embedding_service import EmbeddingServiceError, build_paper_embeddings
from app.services.rag.paper_chunk_service import PaperChunkError, rebuild_paper_chunks

INGEST_STATUS_QUEUED = "queued"
INGEST_STATUS_RUNNING = "running"
INGEST_STATUS_SUCCEEDED = "succeeded"
INGEST_STATUS_FAILED = "failed"

INGEST_STAGE_QUEUED = "queued"
INGEST_STAGE_PARSING = "parsing"
INGEST_STAGE_CHUNKING = "chunking"
INGEST_STAGE_EMBEDDING = "embedding"
INGEST_STAGE_COMPLETED = "completed"

ACTIVE_INGEST_STATUSES = {INGEST_STATUS_QUEUED, INGEST_STATUS_RUNNING}


class PaperIngestError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class PaperWithLatestIngest:
    paper: Paper
    latest_ingest_job: PaperIngestJob | None


def create_paper_ingest_job(
    db: Session,
    paper_id: str,
    embedding_config_id: str | None = None,
) -> PaperIngestJob:
    # 同一篇 PDF 同一时间只允许一个活跃任务，避免解析、切分和 embedding 并发写同一批数据。
    paper = _get_ingestable_paper(db=db, paper_id=paper_id)
    active_job = get_active_ingest_job(db=db, paper_id=paper.id)
    if active_job is not None:
        raise PaperIngestError("PAPER_INGEST_RUNNING", "资料正在处理队列中，请等待当前任务完成")

    job = PaperIngestJob(
        id=str(uuid4()),
        paper_id=paper.id,
        status=INGEST_STATUS_QUEUED,
        stage=INGEST_STAGE_QUEUED,
        max_attempts=settings.ingest_job_max_attempts,
        embedding_config_id=embedding_config_id,
    )
    try:
        db.add(job)
        db.commit()
        db.refresh(job)
        return job
    except OperationalError:
        db.rollback()
        raise
    except Exception as error:
        db.rollback()
        raise PaperIngestError("PAPER_INGEST_CREATE_FAILED", "资料处理任务创建失败，请稍后重试") from error


def create_ingest_job_for_upload(db: Session, paper: Paper) -> PaperIngestJob | None:
    # 非 PDF 当前只归档管理，不进入自动解析和向量入库队列。
    if paper.file_extension.lower() != "pdf":
        return None

    return create_paper_ingest_job(db=db, paper_id=paper.id)


def list_papers_with_latest_ingest(db: Session) -> list[PaperWithLatestIngest]:
    papers = list(db.scalars(select(Paper).order_by(Paper.created_at.desc())))
    latest_jobs_by_paper_id = _latest_jobs_by_paper_id(db=db, paper_ids=[paper.id for paper in papers])
    return [
        PaperWithLatestIngest(paper=paper, latest_ingest_job=latest_jobs_by_paper_id.get(paper.id))
        for paper in papers
    ]


def list_ingest_jobs(
    db: Session,
    paper_id: str | None = None,
    status: str | None = None,
    limit: int = 100,
) -> list[PaperIngestJob]:
    statement = select(PaperIngestJob).order_by(PaperIngestJob.created_at.desc()).limit(min(max(limit, 1), 200))
    if paper_id is not None:
        statement = statement.where(PaperIngestJob.paper_id == paper_id)
    if status is not None:
        statement = statement.where(PaperIngestJob.status == status)

    return list(db.scalars(statement))


def get_active_ingest_job(db: Session, paper_id: str) -> PaperIngestJob | None:
    return db.scalar(
        select(PaperIngestJob)
        .where(PaperIngestJob.paper_id == paper_id, PaperIngestJob.status.in_(ACTIVE_INGEST_STATUSES))
        .order_by(PaperIngestJob.created_at.desc())
        .limit(1)
    )


def has_running_ingest_job(db: Session, paper_id: str) -> bool:
    return db.scalar(
        select(PaperIngestJob.id)
        .where(PaperIngestJob.paper_id == paper_id, PaperIngestJob.status == INGEST_STATUS_RUNNING)
        .limit(1)
    ) is not None


def recover_stale_running_jobs(db: Session) -> int:
    # worker 中断时 running 任务可能不会自动失败；这里把未超出重试次数的旧任务放回队列。
    stale_before = datetime.now(UTC) - timedelta(seconds=settings.ingest_job_running_timeout_seconds)
    stale_jobs = list(
        db.scalars(
            select(PaperIngestJob).where(
                PaperIngestJob.status == INGEST_STATUS_RUNNING,
                PaperIngestJob.locked_at < stale_before,
                PaperIngestJob.attempt_count < PaperIngestJob.max_attempts,
            )
        )
    )

    for job in stale_jobs:
        job.status = INGEST_STATUS_QUEUED
        job.stage = INGEST_STAGE_QUEUED
        job.locked_at = None
        job.started_at = None
        job.error_code = None
        job.error_message = None
        job.updated_at = datetime.now(UTC)

    if stale_jobs:
        db.commit()

    return len(stale_jobs)


def lock_next_queued_job(db: Session) -> PaperIngestJob | None:
    # skip_locked 允许多个 worker 并发抢任务；拿到锁后立即标记 running，防止重复处理同一 PDF。
    job = db.scalar(
        select(PaperIngestJob)
        .where(
            PaperIngestJob.status == INGEST_STATUS_QUEUED,
            PaperIngestJob.attempt_count < PaperIngestJob.max_attempts,
        )
        .order_by(PaperIngestJob.created_at.asc())
        .with_for_update(skip_locked=True)
        .limit(1)
    )
    if job is None:
        db.commit()
        return None

    now = datetime.now(UTC)
    job.status = INGEST_STATUS_RUNNING
    job.stage = INGEST_STAGE_PARSING
    job.attempt_count += 1
    job.started_at = now
    job.locked_at = now
    job.finished_at = None
    job.error_code = None
    job.error_message = None
    job.updated_at = now
    db.commit()
    db.refresh(job)
    return job


def run_ingest_job(db: Session, job_id: str) -> PaperIngestJob:
    job = _refresh_job(db=db, job_id=job_id)

    try:
        # ingest 的顺序必须固定：先解析保留页码，再切分生成 chunk，最后用同一 embedding 配置入库。
        _mark_job_stage(db=db, job=job, stage=INGEST_STAGE_PARSING)
        parse_paper(db=db, paper_id=job.paper_id)

        _mark_job_stage(db=db, job=job, stage=INGEST_STAGE_CHUNKING)
        rebuild_paper_chunks(db=db, paper_id=job.paper_id)

        _mark_job_stage(db=db, job=job, stage=INGEST_STAGE_EMBEDDING)
        provider_config = resolve_embedding_provider_config(db=db, config_id=job.embedding_config_id)
        build_paper_embeddings(db=db, paper_id=job.paper_id, provider_config=provider_config)

        job = _refresh_job(db=db, job_id=job.id)
        job.status = INGEST_STATUS_SUCCEEDED
        job.stage = INGEST_STAGE_COMPLETED
        job.finished_at = datetime.now(UTC)
        job.locked_at = None
        job.error_code = None
        job.error_message = None
        job.updated_at = datetime.now(UTC)
        db.commit()
        db.refresh(job)
        return job
    except (
        PaperParseError,
        PaperChunkError,
        EmbeddingServiceError,
        ProviderConfigError,
        ModelProviderError,
        PaperUploadError,
        PaperIngestError,
    ) as error:
        return _mark_job_failed(db=db, job_id=job.id, code=error.code, message=error.message)
    except OperationalError:
        db.rollback()
        raise
    except Exception as error:
        return _mark_job_failed(
            db=db,
            job_id=job.id,
            code="PAPER_INGEST_FAILED",
            message="资料处理任务失败，请稍后重试",
        )


def _latest_jobs_by_paper_id(db: Session, paper_ids: list[str]) -> dict[str, PaperIngestJob]:
    if not paper_ids:
        return {}

    jobs = list(
        db.scalars(
            select(PaperIngestJob)
            .where(PaperIngestJob.paper_id.in_(paper_ids))
            .order_by(PaperIngestJob.paper_id.asc(), PaperIngestJob.created_at.desc())
        )
    )
    latest_jobs: dict[str, PaperIngestJob] = {}
    for job in jobs:
        latest_jobs.setdefault(job.paper_id, job)

    return latest_jobs


def _get_ingestable_paper(db: Session, paper_id: str) -> Paper:
    try:
        paper = get_paper(db=db, paper_id=paper_id)
    except PaperUploadError as error:
        raise PaperIngestError(error.code, error.message) from error

    if paper.file_extension.lower() != "pdf":
        raise PaperIngestError("PAPER_INGEST_UNSUPPORTED_TYPE", "当前阶段仅 PDF 支持自动处理")

    return paper


def _mark_job_stage(db: Session, job: PaperIngestJob, stage: str) -> None:
    job = _refresh_job(db=db, job_id=job.id)
    job.stage = stage
    job.status = INGEST_STATUS_RUNNING
    job.locked_at = datetime.now(UTC)
    job.updated_at = datetime.now(UTC)
    db.commit()
    db.refresh(job)


def _mark_job_failed(db: Session, job_id: str, code: str, message: str) -> PaperIngestJob:
    # 失败状态写入 job 本身，前端轮询列表时能看到具体阶段和友好错误。
    db.rollback()
    job = _refresh_job(db=db, job_id=job_id)
    job.status = INGEST_STATUS_FAILED
    job.finished_at = datetime.now(UTC)
    job.locked_at = None
    job.error_code = code
    job.error_message = message
    job.updated_at = datetime.now(UTC)
    db.commit()
    db.refresh(job)
    return job


def _refresh_job(db: Session, job_id: str) -> PaperIngestJob:
    job = db.get(PaperIngestJob, job_id)
    if job is None:
        raise PaperIngestError("PAPER_INGEST_NOT_FOUND", "资料处理任务不存在")

    return job
