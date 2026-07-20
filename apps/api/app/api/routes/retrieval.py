from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.qa import (
    AnswerRetrievalMetadataResponse,
    AnswerSourceResponse,
    EvidenceMapItemResponse,
    LiteratureAnswerRequest,
    LiteratureAnswerResponse,
)
from app.schemas.retrieval import RetrievedChunkResponse, RetrievalQueryRequest, RetrievalQueryResponse
from app.services.llm.model_provider_service import (
    ModelProviderError,
    normalize_chat_provider_config,
    normalize_embedding_provider_config,
)
from app.services.rag.answer_service import AnswerServiceError, answer_literature_question
from app.services.rag.retrieval_service import RetrievalServiceError, query_relevant_chunks
from app.services.search.search_service import WebSearchConfig, WebSearchServiceError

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
            api_key=payload.provider_config.api_key,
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


@router.post("/answers", response_model=LiteratureAnswerResponse)
def answer_literature(
    payload: LiteratureAnswerRequest,
    db: Session = Depends(get_db),
) -> LiteratureAnswerResponse:
    try:
        embedding_provider_config = normalize_embedding_provider_config(
            provider=payload.embedding_provider_config.provider,
            model=payload.embedding_provider_config.model,
            api_key=payload.embedding_provider_config.api_key,
            base_url=payload.embedding_provider_config.base_url,
            dimension=payload.embedding_provider_config.dimension,
            timeout_seconds=payload.embedding_provider_config.timeout_seconds,
        )
        chat_provider_config = normalize_chat_provider_config(
            provider=payload.chat_provider_config.provider,
            model=payload.chat_provider_config.model,
            api_key=payload.chat_provider_config.api_key,
            base_url=payload.chat_provider_config.base_url,
            timeout_seconds=payload.chat_provider_config.timeout_seconds,
        )
        result = answer_literature_question(
            db=db,
            question=payload.question,
            paper_ids=payload.paper_ids,
            top_k=payload.top_k,
            embedding_provider_config=embedding_provider_config,
            chat_provider_config=chat_provider_config,
            web_search_config=_web_search_config_from_payload(payload),
        )
        return LiteratureAnswerResponse(
            question=result.question,
            answer=result.answer,
            sources=[AnswerSourceResponse(**source.__dict__) for source in result.sources],
            evidence_map=[EvidenceMapItemResponse(**item.__dict__) for item in result.evidence_map],
            limitations=result.limitations,
            retrieval=AnswerRetrievalMetadataResponse(**result.retrieval.__dict__),
        )
    except RetrievalServiceError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except AnswerServiceError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except ModelProviderError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except WebSearchServiceError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


def _web_search_config_from_payload(payload: LiteratureAnswerRequest) -> WebSearchConfig | None:
    if payload.web_search_config is None:
        return None

    return WebSearchConfig(
        enabled=payload.web_search_config.enabled,
        provider=payload.web_search_config.provider,
        api_key=payload.web_search_config.api_key,
        query=payload.web_search_config.query,
        count=payload.web_search_config.count,
        timeout_seconds=payload.web_search_config.timeout_seconds,
    )


def _database_unavailable_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "code": "DATABASE_UNAVAILABLE",
            "message": "数据库暂不可用，请确认 PostgreSQL 已启动并已执行 embedding 表迁移",
        },
    )


def _status_code_for_error(code: str) -> int:
    if code in {"EMBEDDING_PROVIDER_FAILED", "CHAT_PROVIDER_FAILED"}:
        return status.HTTP_502_BAD_GATEWAY
    if code in {"WEB_SEARCH_PROVIDER_FAILED", "WEB_SEARCH_RESPONSE_INVALID"}:
        return status.HTTP_502_BAD_GATEWAY
    if code in {
        "ANSWER_GENERATION_FAILED",
        "EMBEDDING_DIMENSION_MISMATCH",
        "RETRIEVAL_QUERY_FAILED",
    }:
        return status.HTTP_500_INTERNAL_SERVER_ERROR

    return status.HTTP_400_BAD_REQUEST
