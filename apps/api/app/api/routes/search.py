from fastapi import APIRouter, HTTPException, status

from app.schemas.search import WebSearchRequest, WebSearchResponse, WebSearchResultResponse
from app.services.search.search_service import WebSearchConfig, WebSearchServiceError, search_web_sources

router = APIRouter(prefix="/search", tags=["search"])


@router.post("/web", response_model=WebSearchResponse)
def search_web(payload: WebSearchRequest) -> WebSearchResponse:
    try:
        result = search_web_sources(
            query=payload.query,
            config=WebSearchConfig(
                enabled=True,
                provider=payload.provider,
                api_key=payload.api_key,
                query=payload.query,
                count=payload.count,
                timeout_seconds=payload.timeout_seconds,
            ),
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


def _status_code_for_error(code: str) -> int:
    if code in {"WEB_SEARCH_PROVIDER_FAILED", "WEB_SEARCH_RESPONSE_INVALID"}:
        return status.HTTP_502_BAD_GATEWAY

    return status.HTTP_400_BAD_REQUEST
