from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import Paper

ALLOWED_MIME_TYPES_BY_EXTENSION: dict[str, set[str]] = {
    "pdf": {"application/pdf"},
    "doc": {"application/msword", "application/octet-stream"},
    "docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/octet-stream",
    },
    "txt": {"text/plain"},
    "md": {"text/markdown", "text/plain"},
    "csv": {"text/csv", "application/csv", "application/vnd.ms-excel"},
    "xls": {"application/vnd.ms-excel", "application/octet-stream"},
    "xlsx": {
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/octet-stream",
    },
}


class PaperUploadError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class StoredUpload:
    paper_id: str
    stored_filename: str
    storage_key: str
    size_bytes: int
    digest: str


def list_papers(db: Session) -> list[Paper]:
    statement = select(Paper).order_by(Paper.created_at.desc())
    return list(db.scalars(statement))


def get_paper(db: Session, paper_id: str) -> Paper:
    paper = db.get(Paper, paper_id)
    if paper is None:
        raise PaperUploadError("PAPER_NOT_FOUND", "资料不存在")

    return paper


async def create_paper_from_upload(db: Session, upload_file: UploadFile) -> Paper:
    """保存上传资料并写入资料元信息。

    上传阶段只做文件类型、大小、路径和元信息校验，不在请求线程里解析 PDF；
    PDF 后续会通过 ingest job 异步进入解析、切分和向量入库流程。
    """

    original_filename = Path(upload_file.filename or "").name.strip()
    extension = _get_allowed_extension(original_filename)
    mime_type = upload_file.content_type or "application/octet-stream"
    _validate_mime_type(extension, mime_type)

    paper_id = str(uuid4())
    stored_upload = await _store_upload_file(
        upload_file=upload_file,
        paper_id=paper_id,
        extension=extension,
    )

    paper = Paper(
        id=paper_id,
        original_filename=original_filename,
        stored_filename=stored_upload.stored_filename,
        storage_key=stored_upload.storage_key,
        mime_type=mime_type,
        file_extension=extension,
        size_bytes=stored_upload.size_bytes,
        sha256=stored_upload.digest,
        upload_status="uploaded",
    )

    try:
        db.add(paper)
        db.commit()
        db.refresh(paper)
    except OperationalError:
        db.rollback()
        raise
    except Exception as error:
        db.rollback()
        raise PaperUploadError("PAPER_METADATA_SAVE_FAILED", "资料元信息保存失败") from error

    return paper


def _get_allowed_extension(filename: str) -> str:
    if not filename:
        raise PaperUploadError("EMPTY_FILENAME", "文件名不能为空")

    extension = Path(filename).suffix.lower().lstrip(".")
    allowed_extensions = {item.lower() for item in settings.allowed_upload_extensions}
    if extension not in allowed_extensions:
        raise PaperUploadError("UNSUPPORTED_FILE_TYPE", "暂不支持该文件类型")

    return extension


def _validate_mime_type(extension: str, mime_type: str) -> None:
    allowed_mime_types = ALLOWED_MIME_TYPES_BY_EXTENSION[extension]
    if mime_type not in allowed_mime_types:
        raise PaperUploadError("UNSUPPORTED_FILE_TYPE", "文件类型与扩展名不匹配")


async def _store_upload_file(
    upload_file: UploadFile,
    paper_id: str,
    extension: str,
) -> StoredUpload:
    # 所有上传文件都落在配置的 upload_storage_dir 下，并以 paper_id 隔离，避免原始文件名影响本地路径。
    storage_root = Path(settings.upload_storage_dir).resolve()
    paper_dir = storage_root / paper_id
    stored_filename = f"original.{extension}"
    target_path = (paper_dir / stored_filename).resolve()

    if not target_path.is_relative_to(storage_root):
        raise PaperUploadError("INVALID_STORAGE_PATH", "文件存储路径无效")

    paper_dir.mkdir(parents=True, exist_ok=True)

    max_size_bytes = settings.max_upload_size_mb * 1024 * 1024
    digest = sha256()
    size_bytes = 0

    try:
        with target_path.open("wb") as target_file:
            # 分块写入可以边计算 sha256 边检查大小，避免把大文件一次性读入内存。
            while chunk := await upload_file.read(1024 * 1024):
                size_bytes += len(chunk)
                if size_bytes > max_size_bytes:
                    raise PaperUploadError("FILE_TOO_LARGE", "文件超过大小限制")
                digest.update(chunk)
                target_file.write(chunk)
    except PaperUploadError:
        _remove_partial_upload(target_path=target_path, paper_dir=paper_dir)
        raise
    except Exception as error:
        _remove_partial_upload(target_path=target_path, paper_dir=paper_dir)
        raise PaperUploadError("FILE_SAVE_FAILED", "文件保存失败") from error
    finally:
        await upload_file.close()

    if size_bytes == 0:
        _remove_partial_upload(target_path=target_path, paper_dir=paper_dir)
        raise PaperUploadError("EMPTY_FILE", "不能上传空文件")

    # API 只返回相对 storage key，避免把用户本机绝对路径暴露到前端。
    storage_key = f"uploads/{paper_id}/{stored_filename}"
    return StoredUpload(
        paper_id=paper_id,
        stored_filename=stored_filename,
        storage_key=storage_key,
        size_bytes=size_bytes,
        digest=digest.hexdigest(),
    )


def _remove_partial_upload(target_path: Path, paper_dir: Path) -> None:
    if target_path.exists():
        target_path.unlink()
    try:
        paper_dir.rmdir()
    except OSError:
        pass
