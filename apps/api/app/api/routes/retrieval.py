from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.retrieval import RetrievedChunkResponse, RetrievalQueryRequest, RetrievalQueryResponse
from app.services.llm.model_provider_service import ModelProviderError, normalize_embedding_provider_config
from app.services.rag.retrieval_service import RetrievalServiceError, query_relevant_chunks

router = APIRouter(prefix="/retrieval", tags=["retrieval"])


@router.post("/query", response_model=RetrievalQueryResponse)
def query_retrieval(
    payload: RetrievalQueryRequest,
    db: Session = Depends(get_db),
) -> RetrievalQueryResponse:
    try:
        provider_config = normalize_embedding_provider_config(
            provider=payload.provider_config.provider,
            model=payload.provider_config.model,
            base_url=payload.provider_config.base_url,
            dimension=payload.provider_config.dimension,
            timeout_seconds=payload.provider_config.timeout_seconds,
        )
        result = query_relevant_chunks(
            db=db,
            query=payload.query,
            paper_ids=payload.paper_ids,
            top_k=payload.top_k,
            provider_config=provider_config,
        )
        return RetrievalQueryResponse(
            query=result.query,
            results=[RetrievedChunkResponse(**chunk.__dict__) for chunk in result.results],
            embedding_model=result.embedding_model,
            embedding_dimension=result.embedding_dimension,
            model_provider=result.model_provider,
        )
    except RetrievalServiceError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except ModelProviderError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


def _database_unavailable_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "code": "DATABASE_UNAVAILABLE",
            "message": "数据库暂不可用，请确认 PostgreSQL 已启动并已执行 embedding 表迁移",
        },
    )


def _status_code_for_error(code: str) -> int:
    if code == "EMBEDDING_PROVIDER_FAILED":
        return status.HTTP_502_BAD_GATEWAY
    if code in {"EMBEDDING_DIMENSION_MISMATCH", "RETRIEVAL_QUERY_FAILED"}:
        return status.HTTP_500_INTERNAL_SERVER_ERROR

    return status.HTTP_400_BAD_REQUEST
