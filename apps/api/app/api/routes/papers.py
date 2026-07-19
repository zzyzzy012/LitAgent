from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.papers import (
    PaperBatchUploadResponse,
    PaperChunkPreviewResponse,
    PaperListResponse,
    PaperParseResponse,
    PaperParseResultResponse,
    PaperResponse,
    PaperSectionResponse,
    PaperUploadFailure,
)
from app.services.papers.paper_parse_service import (
    PaperParseError,
    get_parse_result,
    parse_paper,
)
from app.services.papers.paper_upload_service import (
    PaperUploadError,
    create_paper_from_upload,
    get_paper,
    list_papers,
)

router = APIRouter(prefix="/papers", tags=["papers"])


@router.post("", response_model=PaperBatchUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_papers(
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
) -> PaperBatchUploadResponse:
    papers: list[PaperResponse] = []
    failures: list[PaperUploadFailure] = []

    for upload_file in files:
        filename = (upload_file.filename or "未命名文件").strip() or "未命名文件"

        try:
            paper = await create_paper_from_upload(db=db, upload_file=upload_file)
            papers.append(PaperResponse.model_validate(paper))
        except PaperUploadError as error:
            failures.append(
                PaperUploadFailure(
                    filename=filename,
                    code=error.code,
                    message=error.message,
                )
            )
        except OperationalError as error:
            raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 papers 表迁移") from error

    if failures and not papers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "PAPER_BATCH_UPLOAD_FAILED",
                "message": "所有文件都上传失败",
                "failures": [failure.model_dump() for failure in failures],
            },
        )

    return PaperBatchUploadResponse(papers=papers, failures=failures)


@router.get("", response_model=PaperListResponse)
def get_papers(db: Session = Depends(get_db)) -> PaperListResponse:
    try:
        return PaperListResponse(papers=list_papers(db))
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 papers 表迁移") from error


@router.get("/{paper_id}", response_model=PaperResponse)
def get_paper_detail(
    paper_id: str,
    db: Session = Depends(get_db),
) -> PaperResponse:
    try:
        return get_paper(db=db, paper_id=paper_id)
    except PaperUploadError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 papers 表迁移") from error


@router.post("/{paper_id}/parse", response_model=PaperParseResponse)
def parse_paper_detail(
    paper_id: str,
    db: Session = Depends(get_db),
) -> PaperParseResponse:
    try:
        paper = parse_paper(db=db, paper_id=paper_id)
        return PaperParseResponse(paper=PaperResponse.model_validate(paper))
    except PaperParseError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行解析表迁移") from error


@router.get("/{paper_id}/parse-result", response_model=PaperParseResultResponse)
def get_paper_parse_result(
    paper_id: str,
    db: Session = Depends(get_db),
) -> PaperParseResultResponse:
    try:
        result = get_parse_result(db=db, paper_id=paper_id)
        return PaperParseResultResponse(
            paper=PaperResponse.model_validate(result.paper),
            sections=[PaperSectionResponse.model_validate(section) for section in result.sections],
            chunks=[PaperChunkPreviewResponse.model_validate(chunk) for chunk in result.chunks],
            chunk_preview_limit=len(result.chunks),
        )
    except PaperParseError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行解析表迁移") from error


def _database_unavailable_error(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "code": "DATABASE_UNAVAILABLE",
            "message": f"数据库暂不可用，{message}",
        },
    )


def _status_code_for_error(code: str) -> int:
    if code == "PAPER_NOT_FOUND":
        return status.HTTP_404_NOT_FOUND
    if code in {"PAPER_FILE_NOT_FOUND", "PAPER_PARSE_RESULT_NOT_FOUND"}:
        return status.HTTP_404_NOT_FOUND
    if code in {"FILE_SAVE_FAILED", "PAPER_METADATA_SAVE_FAILED", "PAPER_PARSE_FAILED"}:
        return status.HTTP_500_INTERNAL_SERVER_ERROR

    return status.HTTP_400_BAD_REQUEST
