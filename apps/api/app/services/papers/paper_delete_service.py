from pathlib import Path
import shutil

from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import Paper
from app.services.papers.paper_ingest_service import has_running_ingest_job
from app.services.papers.paper_upload_service import PaperUploadError, get_paper


class PaperDeleteError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def delete_paper(db: Session, paper_id: str) -> str:
    # 删除资料会同时清理本地文件和数据库级联数据；运行中的 ingest job 会阻止删除，避免任务读写中途丢文件。
    try:
        paper = get_paper(db=db, paper_id=paper_id)
    except PaperUploadError as error:
        raise PaperDeleteError(error.code, error.message) from error

    try:
        if has_running_ingest_job(db=db, paper_id=paper.id):
            raise PaperDeleteError("PAPER_INGEST_RUNNING", "资料正在处理中，暂不能删除")

        _remove_paper_storage_dirs(paper)
        db.delete(paper)
        db.commit()
        return paper_id
    except OperationalError:
        db.rollback()
        raise
    except PaperDeleteError:
        db.rollback()
        raise
    except Exception as error:
        db.rollback()
        raise PaperDeleteError("PAPER_DELETE_FAILED", "资料删除失败，请稍后重试") from error


def _remove_paper_storage_dirs(paper: Paper) -> None:
    upload_root = Path(settings.upload_storage_dir).resolve()
    extracted_root = Path(settings.extracted_storage_dir).resolve()
    _remove_storage_dir(root=upload_root, paper_id=paper.id)
    _remove_storage_dir(root=extracted_root, paper_id=paper.id)


def _remove_storage_dir(root: Path, paper_id: str) -> None:
    target_dir = (root / paper_id).resolve()
    if not target_dir.is_relative_to(root):
        raise PaperDeleteError("INVALID_STORAGE_PATH", "资料存储路径无效")
    if not target_dir.exists():
        return
    if not target_dir.is_dir():
        raise PaperDeleteError("INVALID_STORAGE_PATH", "资料存储路径无效")

    # 删除只允许发生在已校验的 storage 子目录内，避免误删用户机器上的其他文件。
    shutil.rmtree(target_dir)
