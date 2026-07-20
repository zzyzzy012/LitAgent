from dataclasses import dataclass
from datetime import UTC, datetime
import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from app.core.config import settings

BRAVE_WEB_SEARCH_URL = "https://api.search.brave.com/res/v1/web/search"
SUPPORTED_SEARCH_PROVIDER = "brave"


class WebSearchServiceError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class WebSearchConfig:
    enabled: bool
    provider: str
    api_key: str | None
    query: str | None
    count: int
    timeout_seconds: int


@dataclass(frozen=True)
class WebSearchResult:
    source_id: str
    title: str
    url: str
    source_name: str | None
    snippet: str
    accessed_at: str
    rank: int


@dataclass(frozen=True)
class WebSearchResultSet:
    query: str
    provider: str
    results: list[WebSearchResult]


def search_web_sources(query: str, config: WebSearchConfig) -> WebSearchResultSet:
    normalized_provider = config.provider.strip().lower()
    if normalized_provider != SUPPORTED_SEARCH_PROVIDER:
        raise WebSearchServiceError("WEB_SEARCH_PROVIDER_UNSUPPORTED", "第一版联网搜索仅支持 Brave Search")

    normalized_query = query.strip()
    if not normalized_query:
        return WebSearchResultSet(query=normalized_query, provider=SUPPORTED_SEARCH_PROVIDER, results=[])

    api_key = _resolve_search_api_key(config.api_key)
    if not api_key:
        raise WebSearchServiceError("WEB_SEARCH_PROVIDER_NOT_CONFIGURED", "请填写 Brave Search API Key 或在 .env 中配置 BRAVE_API_KEY")

    try:
        payload = _request_brave_search(
            query=normalized_query,
            api_key=api_key,
            count=config.count,
            timeout_seconds=config.timeout_seconds,
        )
    except WebSearchServiceError:
        raise
    except Exception as error:
        raise WebSearchServiceError("WEB_SEARCH_PROVIDER_FAILED", "联网搜索失败，请稍后重试") from error

    return WebSearchResultSet(
        query=normalized_query,
        provider=SUPPORTED_SEARCH_PROVIDER,
        results=_parse_brave_results(payload),
    )


def _resolve_search_api_key(request_api_key: str | None) -> str:
    # 搜索 API Key 和模型 Key 一样只用于服务端请求；临时填写不落库，留空时回退到 .env。
    if request_api_key and request_api_key.strip():
        return request_api_key.strip()

    return (settings.get_provider_api_key("brave") or "").strip()


def _request_brave_search(query: str, api_key: str, count: int, timeout_seconds: int) -> dict:
    url = f"{BRAVE_WEB_SEARCH_URL}?{urlencode({'q': query, 'count': count})}"
    request = Request(
        url=url,
        headers={
            "Accept": "application/json",
            "X-Subscription-Token": api_key,
        },
        method="GET",
    )

    try:
        with urlopen(request, timeout=timeout_seconds) as response:
            response_body = response.read().decode("utf-8")
    except HTTPError as error:
        if error.code in {401, 403}:
            raise WebSearchServiceError("WEB_SEARCH_PROVIDER_NOT_CONFIGURED", "Brave Search API Key 无效或无权限") from error
        raise WebSearchServiceError("WEB_SEARCH_PROVIDER_FAILED", "Brave Search 调用失败") from error
    except URLError as error:
        raise WebSearchServiceError("WEB_SEARCH_PROVIDER_FAILED", "无法连接 Brave Search 服务") from error

    try:
        payload = json.loads(response_body)
    except json.JSONDecodeError as error:
        raise WebSearchServiceError("WEB_SEARCH_RESPONSE_INVALID", "Brave Search 返回格式无效") from error

    if not isinstance(payload, dict):
        raise WebSearchServiceError("WEB_SEARCH_RESPONSE_INVALID", "Brave Search 返回格式无效")

    return payload


def _parse_brave_results(payload: dict) -> list[WebSearchResult]:
    web_payload = payload.get("web")
    raw_results = web_payload.get("results") if isinstance(web_payload, dict) else []
    if not isinstance(raw_results, list):
        return []

    accessed_at = datetime.now(UTC).isoformat()
    results: list[WebSearchResult] = []
    for index, item in enumerate(raw_results):
        if not isinstance(item, dict):
            continue

        title = item.get("title")
        url = item.get("url")
        snippet = item.get("description") or item.get("snippet")
        source_name = item.get("profile", {}).get("name") if isinstance(item.get("profile"), dict) else None
        if not isinstance(title, str) or not isinstance(url, str) or not isinstance(snippet, str):
            continue

        results.append(
            WebSearchResult(
                source_id=f"W{len(results) + 1}",
                title=title.strip(),
                url=url.strip(),
                source_name=source_name.strip() if isinstance(source_name, str) and source_name.strip() else None,
                snippet=" ".join(snippet.split()),
                accessed_at=accessed_at,
                rank=index + 1,
            )
        )

    return results
