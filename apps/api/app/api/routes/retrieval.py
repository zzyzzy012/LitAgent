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
)
from app.services.models.provider_config_service import (
    ProviderConfigError,
    resolve_chat_provider_config,
    resolve_embedding_provider_config,
    resolve_web_search_config,
)
from app.services.rag.answer_service import AnswerServiceError, answer_literature_question
from app.services.rag.retrieval_service import RetrievalServiceError, query_relevant_chunks
from app.services.search.search_service import WebSearchConfig, WebSearchServiceError

router = APIRouter(prefix="/retrieval", tags=["retrieval"])


# 纯检索接口用于调试和资料库检索预览，返回结果必须包含 chunk、页码和 embedding 配置元数据。
@router.post("/query", response_model=RetrievalQueryResponse)
def query_retrieval(
    payload: RetrievalQueryRequest,
    db: Session = Depends(get_db),
) -> RetrievalQueryResponse:
    try:
        provider_config = resolve_embedding_provider_config(db=db, config_id=payload.config_id)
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
    except ProviderConfigError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


# 一次性问答接口不写入会话历史；它仍然走同一套 RAG、可选联网搜索和 evidence map 生成流程。
@router.post("/answers", response_model=LiteratureAnswerResponse)
def answer_literature(
    payload: LiteratureAnswerRequest,
    db: Session = Depends(get_db),
) -> LiteratureAnswerResponse:
    try:
        embedding_provider_config = resolve_embedding_provider_config(db=db, config_id=payload.embedding_config_id)
        chat_provider_config = resolve_chat_provider_config(db=db, config_id=payload.chat_config_id)
        result = answer_literature_question(
            db=db,
            question=payload.question,
            paper_ids=payload.paper_ids,
            top_k=payload.top_k,
            embedding_provider_config=embedding_provider_config,
            chat_provider_config=chat_provider_config,
            web_search_config=_web_search_config_from_payload(db=db, payload=payload),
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
    except ProviderConfigError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


# 联网搜索配置从请求体解析为 service 对象；禁用时返回 None，避免误触发第三方搜索。
def _web_search_config_from_payload(db: Session, payload: LiteratureAnswerRequest) -> WebSearchConfig | None:
    if payload.web_search_config is None:
        return None

    resolved_config = resolve_web_search_config(
        db=db,
        enabled=payload.web_search_config.enabled,
        query=payload.web_search_config.query,
        config_id=payload.web_search_config.config_id,
        count=payload.web_search_config.count,
        timeout_seconds=payload.web_search_config.timeout_seconds,
    )
    return resolved_config.config if resolved_config else None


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
