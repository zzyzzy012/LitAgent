import asyncio
import logging
from contextlib import suppress

from sqlalchemy.exc import OperationalError

from app.core.config import settings
from app.db.session import SessionLocal
from app.services.papers.paper_ingest_service import (
    lock_next_queued_job,
    recover_stale_running_jobs,
    run_ingest_job,
)

logger = logging.getLogger(__name__)


class PaperIngestWorker:
    def __init__(self) -> None:
        self._task: asyncio.Task[None] | None = None
        self._stop_event = asyncio.Event()

    def start(self) -> None:
        if self._task is not None and not self._task.done():
            return

        self._stop_event.clear()
        self._task = asyncio.create_task(self._run_loop())

    async def stop(self) -> None:
        if self._task is None:
            return

        self._stop_event.set()
        self._task.cancel()
        with suppress(asyncio.CancelledError):
            await self._task
        self._task = None

    async def _run_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                await asyncio.to_thread(_run_once)
            except Exception:
                logger.exception("paper ingest worker loop failed")

            await asyncio.sleep(settings.ingest_worker_interval_seconds)


def _run_once() -> None:
    with SessionLocal() as db:
        try:
            recover_stale_running_jobs(db=db)
            job = lock_next_queued_job(db=db)
        except OperationalError:
            db.rollback()
            logger.exception("paper ingest worker failed to lock queued job")
            return

    if job is None:
        return

    # 每个任务使用独立 session，避免解析、切分和向量入库过程复用锁定任务时的事务状态。
    with SessionLocal() as job_db:
        try:
            run_ingest_job(db=job_db, job_id=job.id)
        except OperationalError:
            job_db.rollback()
            logger.exception("paper ingest job database error", extra={"job_id": job.id, "paper_id": job.paper_id})
        except Exception:
            logger.exception("paper ingest job unexpected error", extra={"job_id": job.id, "paper_id": job.paper_id})


paper_ingest_worker = PaperIngestWorker()
