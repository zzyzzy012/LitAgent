from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.search import WebSearchRequest, WebSearchResponse, WebSearchResultResponse
from app.services.models.provider_config_service import ProviderConfigError, resolve_web_search_config
from app.services.search.search_service import WebSearchServiceError, search_web_sources

router = APIRouter(prefix="/search", tags=["search"])


@router.post("/web", response_model=WebSearchResponse)
def search_web(payload: WebSearchRequest, db: Session = Depends(get_db)) -> WebSearchResponse:
    try:
        resolved_config = resolve_web_search_config(
            db=db,
            enabled=True,
            query=payload.query,
            config_id=payload.config_id,
            count=payload.count,
            timeout_seconds=payload.timeout_seconds,
        )
        if resolved_config is None:
            return WebSearchResponse(query=payload.query, provider="", results=[])
        result = search_web_sources(
            query=payload.query,
            config=resolved_config.config,
        )
        return WebSearchResponse(
            query=result.query,
            provider=result.provider,
            results=[WebSearchResultResponse(**item.__dict__) for item in result.results],
        )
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
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "DATABASE_UNAVAILABLE",
                "message": "数据库暂不可用，请确认 PostgreSQL 已启动并已执行 model_configs 表迁移",
            },
        ) from error


def _status_code_for_error(code: str) -> int:
    if code in {"WEB_SEARCH_PROVIDER_FAILED", "WEB_SEARCH_RESPONSE_INVALID"}:
        return status.HTTP_502_BAD_GATEWAY

    return status.HTTP_400_BAD_REQUEST
