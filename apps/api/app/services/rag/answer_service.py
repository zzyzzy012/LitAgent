import json
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.services.llm.model_provider_service import (
    ChatProviderConfig,
    EmbeddingProviderConfig,
    ModelProviderError,
    generate_chat_completion,
)
from app.services.rag.retrieval_service import RetrievedChunk, RetrievalServiceError, query_relevant_chunks
from app.services.search.search_service import WebSearchConfig, WebSearchResult, WebSearchServiceError, search_web_sources

MIN_RELIABLE_SCORE = 0.05
MAX_CONTEXT_CHARS_PER_SOURCE = 1200


class AnswerServiceError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class AnswerSource:
    source_id: str
    source_type: str
    paper_id: str | None
    chunk_id: str | None
    chunk_index: int | None
    section_title: str | None
    source_page_start: int | None
    source_page_end: int | None
    parse_quality: str | None
    score: float
    snippet: str
    title: str | None = None
    url: str | None = None
    source_name: str | None = None
    accessed_at: str | None = None
    rank: int | None = None


@dataclass(frozen=True)
class EvidenceMapItem:
    claim: str
    source_type: str
    source_ids: list[str]
    confidence: str
    note: str | None


@dataclass(frozen=True)
class AnswerRetrievalMetadata:
    embedding_model: str
    embedding_dimension: int
    model_provider: str
    top_k: int
    result_count: int
    web_search_enabled: bool
    web_search_provider: str | None
    web_search_query: str | None
    web_search_result_count: int


@dataclass(frozen=True)
class LiteratureAnswerResult:
    question: str
    answer: str
    sources: list[AnswerSource]
    evidence_map: list[EvidenceMapItem]
    limitations: list[str]
    retrieval: AnswerRetrievalMetadata


def answer_literature_question(
    db: Session,
    question: str,
    paper_ids: list[str] | None,
    top_k: int,
    embedding_provider_config: EmbeddingProviderConfig,
    chat_provider_config: ChatProviderConfig,
    web_search_config: WebSearchConfig | None = None,
) -> LiteratureAnswerResult:
    """执行一次 RAG 问答生成。

    主流程会先检索本地文献，再按需补充联网搜索，最后把来源结构交给 chat 模型生成 JSON；
    没有来源时直接返回“不足以回答”，不调用模型凭空补全事实。
    """

    normalized_question = question.strip()
    if not normalized_question:
        raise AnswerServiceError("RETRIEVAL_QUERY_EMPTY", "请输入需要回答的问题")

    try:
        retrieval_result = query_relevant_chunks(
            db=db,
            query=normalized_question,
            paper_ids=paper_ids,
            top_k=top_k,
            provider_config=embedding_provider_config,
        )
    except RetrievalServiceError:
        raise

    paper_sources = _build_paper_sources(retrieval_result.results)
    web_search_results = _search_optional_web_sources(normalized_question, web_search_config)
    # 联网搜索是可选能力；关闭时不能访问空结果对象，否则资料库问答会在进入 chat 前失败。
    web_sources = _build_web_sources(web_search_results.results if web_search_results else [])
    sources = [*paper_sources, *web_sources]
    retrieval_metadata = AnswerRetrievalMetadata(
        embedding_model=retrieval_result.embedding_model,
        embedding_dimension=retrieval_result.embedding_dimension,
        model_provider=retrieval_result.model_provider,
        top_k=top_k,
        result_count=len(sources),
        web_search_enabled=bool(web_search_config and web_search_config.enabled),
        web_search_provider=web_search_results.provider if web_search_results else None,
        web_search_query=web_search_results.query if web_search_results else None,
        web_search_result_count=len(web_sources),
    )

    if not sources:
        return LiteratureAnswerResult(
            question=normalized_question,
            answer="资料库中没有检索到足够相关的文献依据，暂时不能基于已有文献给出可靠答案。",
            sources=[],
            evidence_map=[],
            limitations=["本地文献和联网搜索均没有可用来源，系统未调用 chat 模型补全事实。"],
            retrieval=retrieval_metadata,
        )

    try:
        completion_result = generate_chat_completion(
            messages=_build_messages(question=normalized_question, sources=sources),
            config=chat_provider_config,
        )
        parsed_payload = _parse_answer_payload(completion_result.content)
        evidence_map = _sanitize_evidence_map(parsed_payload.evidence_map, {source.source_id for source in sources})
        limitations = _build_limitations(
            payload_limitations=parsed_payload.limitations,
            sources=sources,
            evidence_map=evidence_map,
        )

        return LiteratureAnswerResult(
            question=normalized_question,
            answer=parsed_payload.answer,
            sources=sources,
            evidence_map=evidence_map,
            limitations=limitations,
            retrieval=retrieval_metadata,
        )
    except ModelProviderError:
        raise
    except AnswerServiceError:
        raise
    except Exception as error:
        raise AnswerServiceError("ANSWER_GENERATION_FAILED", "文献问答生成失败，请稍后重试") from error


@dataclass(frozen=True)
class ParsedAnswerPayload:
    answer: str
    evidence_map: list[EvidenceMapItem]
    limitations: list[str]


def _build_paper_sources(chunks: list[RetrievedChunk]) -> list[AnswerSource]:
    # 分数过低的 chunk 不进入 prompt，降低无关片段诱导模型生成错误结论的概率。
    reliable_chunks = [chunk for chunk in chunks if chunk.score >= MIN_RELIABLE_SCORE]
    return [
        AnswerSource(
            source_id=f"P{index + 1}",
            source_type="uploaded_paper",
            paper_id=chunk.paper_id,
            chunk_id=chunk.chunk_id,
            chunk_index=chunk.chunk_index,
            section_title=chunk.section_title,
            source_page_start=chunk.source_page_start,
            source_page_end=chunk.source_page_end,
            parse_quality=chunk.parse_quality,
            score=chunk.score,
            snippet=_truncate_source_text(chunk.chunk_text),
        )
        for index, chunk in enumerate(reliable_chunks)
    ]


@dataclass(frozen=True)
class OptionalWebSearchResultSet:
    query: str
    provider: str
    results: list[WebSearchResult]


def _search_optional_web_sources(
    question: str,
    config: WebSearchConfig | None,
) -> OptionalWebSearchResultSet | None:
    # 联网搜索是显式开关；query 默认等于用户问题，避免把完整草稿或 PDF 内容发给搜索 API。
    if not config or not config.enabled:
        return None

    search_query = (config.query or question).strip()
    if not search_query:
        return OptionalWebSearchResultSet(query="", provider=config.provider, results=[])

    result = search_web_sources(query=search_query, config=config)
    return OptionalWebSearchResultSet(query=result.query, provider=result.provider, results=result.results)


def _build_web_sources(results: list[WebSearchResult]) -> list[AnswerSource]:
    return [
        AnswerSource(
            source_id=result.source_id,
            source_type="web_search",
            paper_id=None,
            chunk_id=None,
            chunk_index=None,
            section_title=None,
            source_page_start=None,
            source_page_end=None,
            parse_quality=None,
            score=max(0.0, 1.0 - (result.rank - 1) * 0.05),
            snippet=_truncate_source_text(result.snippet),
            title=result.title,
            url=result.url,
            source_name=result.source_name,
            accessed_at=result.accessed_at,
            rank=result.rank,
        )
        for result in results
    ]


def _build_messages(question: str, sources: list[AnswerSource]) -> list[dict[str, str]]:
    # Prompt 明确拆分约束、用户问题和检索上下文，避免模型把自身常识伪装成文献来源。
    system_message = (
        "你是 LitAgent 的文献问答助手。只能基于给定来源回答。"
        "来源类型包括 uploaded_paper 和 web_search。"
        "不得编造引用、作者、年份、DOI、页码、数据来源或研究结论。"
        "如果依据不足，必须说明不足。"
        "必须输出严格 JSON，不要输出 Markdown。"
    )
    context = "\n\n".join(
        _format_source_for_prompt(source)
        for source in sources
    )
    user_message = (
        f"用户问题：{question}\n\n"
        f"检索上下文：\n{context}\n\n"
        "请返回 JSON："
        '{"answer":"回答正文，关键事实后用 [P1] 或 [W1] 这样的来源标记",'
        '"evidence_map":[{"claim":"关键观点","source_type":"uploaded_paper|web_search|model_summary","source_ids":["P1"],"confidence":"high|medium|low","note":"证据边界"}],'
        '"limitations":["证据不足或人工复核提示"]}'
    )
    return [
        {"role": "system", "content": system_message},
        {"role": "user", "content": user_message},
    ]


def _parse_answer_payload(content: str) -> ParsedAnswerPayload:
    # chat provider 必须返回 JSON，解析失败时不把原始模型输出当成可用答案。
    cleaned_content = content.strip()
    if cleaned_content.startswith("```"):
        cleaned_content = cleaned_content.strip("`").removeprefix("json").strip()

    try:
        payload = json.loads(cleaned_content)
    except json.JSONDecodeError as error:
        raise AnswerServiceError("ANSWER_RESPONSE_INVALID", "chat provider 未返回可解析的问答结构") from error

    answer = payload.get("answer")
    if not isinstance(answer, str) or not answer.strip():
        raise AnswerServiceError("ANSWER_RESPONSE_INVALID", "chat provider 返回的答案为空")

    evidence_map = []
    raw_evidence_items = payload.get("evidence_map", [])
    if isinstance(raw_evidence_items, list):
        for item in raw_evidence_items:
            if not isinstance(item, dict):
                continue
            claim = item.get("claim")
            source_ids = item.get("source_ids")
            confidence = item.get("confidence")
            note = item.get("note")
            if not isinstance(claim, str) or not isinstance(source_ids, list) or not isinstance(confidence, str):
                continue
            evidence_map.append(
                EvidenceMapItem(
                    claim=claim.strip(),
                    source_type=_normalize_source_type(item.get("source_type")),
                    source_ids=[source_id for source_id in source_ids if isinstance(source_id, str)],
                    confidence=confidence.strip(),
                    note=note.strip() if isinstance(note, str) and note.strip() else None,
                )
            )

    raw_limitations = payload.get("limitations", [])
    limitations = [item.strip() for item in raw_limitations if isinstance(item, str) and item.strip()]

    return ParsedAnswerPayload(answer=answer.strip(), evidence_map=evidence_map, limitations=limitations)


def _sanitize_evidence_map(
    evidence_map: list[EvidenceMapItem],
    valid_source_ids: set[str],
) -> list[EvidenceMapItem]:
    # 清洗 evidence map 时剔除不存在的来源 ID，防止模型编造 P99、W99 之类的引用标记。
    sanitized_items: list[EvidenceMapItem] = []
    for item in evidence_map:
        valid_item_source_ids = [source_id for source_id in item.source_ids if source_id in valid_source_ids]
        if item.source_type != "model_summary" and not valid_item_source_ids:
            continue
        sanitized_items.append(
            EvidenceMapItem(
                claim=item.claim,
                source_type=item.source_type,
                source_ids=valid_item_source_ids,
                confidence=item.confidence if item.confidence in {"high", "medium", "low"} else "medium",
                note=item.note,
            )
        )
    return sanitized_items


def _build_limitations(
    payload_limitations: list[str],
    sources: list[AnswerSource],
    evidence_map: list[EvidenceMapItem],
) -> list[str]:
    # limitations 把来源不足、低质量解析和联网搜索摘要风险显式带回前端，提醒用户复核。
    limitations = list(dict.fromkeys(payload_limitations))
    if not evidence_map:
        limitations.append("模型未返回可校验的 evidence map，请人工复核答案与来源。")
    if any(source.parse_quality == "low" for source in sources if source.source_type == "uploaded_paper"):
        limitations.append("部分来源解析质量较低，答案需要结合原文复核。")
    if any(source.source_type == "web_search" for source in sources):
        limitations.append("联网搜索结果仅基于搜索摘要和 URL，政策细节请打开原始链接复核。")
    return limitations


def _format_source_for_prompt(source: AnswerSource) -> str:
    if source.source_type == "web_search":
        return (
            f"[{source.source_id}]\n"
            f"source_type: web_search\n"
            f"title: {source.title or '未知标题'}\n"
            f"url: {source.url or '未知 URL'}\n"
            f"source_name: {source.source_name or '未知来源'}\n"
            f"accessed_at: {source.accessed_at or '未知访问时间'}\n"
            f"rank: {source.rank or '未知'}\n"
            f"snippet: {source.snippet}"
        )

    return (
        f"[{source.source_id}]\n"
        f"source_type: uploaded_paper\n"
        f"paper_id: {source.paper_id}\n"
        f"chunk_id: {source.chunk_id}\n"
        f"section: {source.section_title or '未知章节'}\n"
        f"pages: {_format_page_range(source.source_page_start, source.source_page_end)}\n"
        f"parse_quality: {source.parse_quality}\n"
        f"score: {source.score:.3f}\n"
        f"text: {source.snippet}"
    )


def _normalize_source_type(value: object) -> str:
    if isinstance(value, str) and value in {"uploaded_paper", "web_search", "model_summary"}:
        return value
    return "uploaded_paper"


def _truncate_source_text(text: str) -> str:
    # 进入 prompt 的每个来源都限制长度，避免把整段论文或过长网页摘要直接发送给外部模型。
    normalized_text = " ".join(text.split())
    if len(normalized_text) <= MAX_CONTEXT_CHARS_PER_SOURCE:
        return normalized_text
    return f"{normalized_text[:MAX_CONTEXT_CHARS_PER_SOURCE]}..."


def _format_page_range(start: int | None, end: int | None) -> str:
    if start is None and end is None:
        return "未知"
    if start == end or end is None:
        return str(start)
    return f"{start}-{end}"
