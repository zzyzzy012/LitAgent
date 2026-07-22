from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.papers import (
    PaperBatchUploadResponse,
    PaperChunkBuildResponse,
    PaperChunkListResponse,
    PaperChunkPreviewResponse,
    PaperChunkResponse,
    PaperDeleteResponse,
    PaperListResponse,
    PaperParseResponse,
    PaperParseResultResponse,
    PaperResponse,
    PaperSectionResponse,
    PaperUploadFailure,
)
from app.schemas.paper_ingest import PaperIngestJobListResponse, PaperIngestJobResponse, PaperIngestStartRequest
from app.schemas.retrieval import PaperEmbeddingBuildRequest, PaperEmbeddingBuildResponse
from app.services.llm.model_provider_service import ModelProviderError
from app.services.models.provider_config_service import ProviderConfigError, resolve_embedding_provider_config
from app.services.rag.embedding_service import EmbeddingServiceError, build_paper_embeddings
from app.services.rag.paper_chunk_service import (
    PaperChunkError,
    list_paper_chunks,
    rebuild_paper_chunks,
)
from app.services.papers.paper_parse_service import (
    PaperParseError,
    get_parse_result,
    parse_paper,
)
from app.services.papers.paper_delete_service import PaperDeleteError, delete_paper
from app.services.papers.paper_ingest_service import (
    PaperIngestError,
    create_ingest_job_for_upload,
    create_paper_ingest_job,
    list_ingest_jobs,
    list_papers_with_latest_ingest,
)
from app.services.papers.paper_upload_service import (
    PaperUploadError,
    create_paper_from_upload,
    get_paper,
)

router = APIRouter(prefix="/papers", tags=["papers"])


@router.post("", response_model=PaperBatchUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_papers(
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
) -> PaperBatchUploadResponse:
    """批量上传资料并创建必要的 ingest 任务。

    单个失败会进入 failures，成功的 PDF 会立即创建 ingest 任务；
    route 不解析文件内容，只负责把 UploadFile 交给 service 并统一返回成功/失败清单。
    """

    papers: list[PaperResponse] = []
    failures: list[PaperUploadFailure] = []

    for upload_file in files:
        filename = (upload_file.filename or "未命名文件").strip() or "未命名文件"

        try:
            paper = await create_paper_from_upload(db=db, upload_file=upload_file)
            ingest_job = create_ingest_job_for_upload(db=db, paper=paper)
            papers.append(_paper_response(paper=paper, latest_ingest_job=ingest_job))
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


# 资料列表需要同时返回最新 ingest job，前端才能展示解析、切分和向量入库的实时阶段。
@router.get("", response_model=PaperListResponse)
def get_papers(db: Session = Depends(get_db)) -> PaperListResponse:
    try:
        return PaperListResponse(
            papers=[
                _paper_response(paper=item.paper, latest_ingest_job=item.latest_ingest_job)
                for item in list_papers_with_latest_ingest(db)
            ]
        )
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 papers 表迁移") from error


@router.get("/ingest-jobs", response_model=PaperIngestJobListResponse)
def get_ingest_jobs(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> PaperIngestJobListResponse:
    try:
        jobs = list_ingest_jobs(db=db, status=status_filter)
        return PaperIngestJobListResponse(jobs=[PaperIngestJobResponse.model_validate(job) for job in jobs])
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 ingest 表迁移") from error


@router.get("/{paper_id}", response_model=PaperResponse)
def get_paper_detail(
    paper_id: str,
    db: Session = Depends(get_db),
) -> PaperResponse:
    try:
        paper = get_paper(db=db, paper_id=paper_id)
        latest_job = next(iter(list_ingest_jobs(db=db, paper_id=paper_id, limit=1)), None)
        return _paper_response(paper=paper, latest_ingest_job=latest_job)
    except PaperUploadError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 papers 表迁移") from error


# 手动或上传后创建的 ingest job 都走同一套队列，避免页面直接调用解析、切分、embedding 多个接口。
@router.post("/{paper_id}/ingest", response_model=PaperIngestJobResponse, status_code=status.HTTP_201_CREATED)
def start_paper_ingest(
    paper_id: str,
    payload: PaperIngestStartRequest,
    db: Session = Depends(get_db),
) -> PaperIngestJobResponse:
    try:
        job = create_paper_ingest_job(
            db=db,
            paper_id=paper_id,
            embedding_config_id=payload.embedding_config_id,
        )
        return PaperIngestJobResponse.model_validate(job)
    except PaperIngestError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 ingest 表迁移") from error


@router.get("/{paper_id}/ingest-jobs", response_model=PaperIngestJobListResponse)
def get_paper_ingest_jobs(
    paper_id: str,
    db: Session = Depends(get_db),
) -> PaperIngestJobListResponse:
    try:
        get_paper(db=db, paper_id=paper_id)
        jobs = list_ingest_jobs(db=db, paper_id=paper_id)
        return PaperIngestJobListResponse(jobs=[PaperIngestJobResponse.model_validate(job) for job in jobs])
    except PaperUploadError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 ingest 表迁移") from error


# 删除资料会触发文件、解析结果、分片和向量数据清理，实际安全边界在 delete_paper service 中校验。
@router.delete("/{paper_id}", response_model=PaperDeleteResponse)
def delete_paper_detail(
    paper_id: str,
    db: Session = Depends(get_db),
) -> PaperDeleteResponse:
    try:
        deleted_paper_id = delete_paper(db=db, paper_id=paper_id)
        return PaperDeleteResponse(paper_id=deleted_paper_id, deleted=True)
    except PaperDeleteError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 papers 表迁移") from error


# 手动解析接口保留用于调试和单步处理；正常上传后的完整流程由 ingest worker 串联执行。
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


# 解析结果只返回受限数量的 chunk 预览，避免一次接口把整篇 PDF 文本返回给前端。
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


@router.post("/{paper_id}/chunks", response_model=PaperChunkBuildResponse)
def build_paper_chunks(
    paper_id: str,
    db: Session = Depends(get_db),
) -> PaperChunkBuildResponse:
    try:
        result = rebuild_paper_chunks(db=db, paper_id=paper_id)
        return PaperChunkBuildResponse(
            paper=PaperResponse.model_validate(result.paper),
            chunks=[PaperChunkResponse.model_validate(chunk) for chunk in result.chunks],
            total=result.total,
        )
    except PaperChunkError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行解析表迁移") from error


@router.get("/{paper_id}/chunks", response_model=PaperChunkListResponse)
def get_paper_chunks(
    paper_id: str,
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> PaperChunkListResponse:
    try:
        result = list_paper_chunks(db=db, paper_id=paper_id, limit=limit, offset=offset)
        return PaperChunkListResponse(
            paper=PaperResponse.model_validate(result.paper),
            chunks=[PaperChunkResponse.model_validate(chunk) for chunk in result.chunks],
            total=result.total,
            limit=result.limit,
            offset=result.offset,
        )
    except PaperChunkError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行解析表迁移") from error


# 向量入库入口先解析模型配置，再调用 embedding service；route 不接触真实 API Key 和向量值。
@router.post("/{paper_id}/embeddings", response_model=PaperEmbeddingBuildResponse)
def build_embeddings(
    paper_id: str,
    payload: PaperEmbeddingBuildRequest,
    db: Session = Depends(get_db),
) -> PaperEmbeddingBuildResponse:
    try:
        provider_config = resolve_embedding_provider_config(db=db, config_id=payload.config_id)
        result = build_paper_embeddings(db=db, paper_id=paper_id, provider_config=provider_config)
        return PaperEmbeddingBuildResponse(
            paper_id=result.paper_id,
            embedded_count=result.embedded_count,
            skipped_count=result.skipped_count,
            embedding_model=result.embedding_model,
            embedding_dimension=result.embedding_dimension,
            model_provider=result.model_provider,
        )
    except EmbeddingServiceError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except ModelProviderError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except ProviderConfigError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error("请确认 PostgreSQL 已启动并已执行 embedding 表迁移") from error


def _database_unavailable_error(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "code": "DATABASE_UNAVAILABLE",
            "message": f"数据库暂不可用，{message}",
        },
    )


def _paper_response(paper, latest_ingest_job=None) -> PaperResponse:
    response = PaperResponse.model_validate(paper)
    if latest_ingest_job is None:
        return response

    return response.model_copy(
        update={"latest_ingest_job": PaperIngestJobResponse.model_validate(latest_ingest_job)}
    )


def _status_code_for_error(code: str) -> int:
    if code == "PAPER_NOT_FOUND":
        return status.HTTP_404_NOT_FOUND
    if code == "PAPER_INGEST_RUNNING":
        return status.HTTP_409_CONFLICT
    if code in {"PAPER_FILE_NOT_FOUND", "PAPER_PARSE_RESULT_NOT_FOUND"}:
        return status.HTTP_404_NOT_FOUND
    if code == "EMBEDDING_PROVIDER_FAILED":
        return status.HTTP_502_BAD_GATEWAY
    if code in {
        "FILE_SAVE_FAILED",
        "PAPER_METADATA_SAVE_FAILED",
        "PAPER_PARSE_FAILED",
        "PAPER_CHUNK_FAILED",
        "PAPER_DELETE_FAILED",
        "PAPER_INGEST_CREATE_FAILED",
        "EMBEDDING_BUILD_FAILED",
        "EMBEDDING_DIMENSION_MISMATCH",
    }:
        return status.HTTP_500_INTERNAL_SERVER_ERROR

    return status.HTTP_400_BAD_REQUEST
