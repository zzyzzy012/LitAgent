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
    paper_id: str
    chunk_id: str
    chunk_index: int
    section_title: str | None
    source_page_start: int | None
    source_page_end: int | None
    parse_quality: str
    score: float
    snippet: str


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
) -> LiteratureAnswerResult:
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

    sources = _build_sources(retrieval_result.results)
    retrieval_metadata = AnswerRetrievalMetadata(
        embedding_model=retrieval_result.embedding_model,
        embedding_dimension=retrieval_result.embedding_dimension,
        model_provider=retrieval_result.model_provider,
        top_k=top_k,
        result_count=len(sources),
    )

    if not sources:
        return LiteratureAnswerResult(
            question=normalized_question,
            answer="资料库中没有检索到足够相关的文献依据，暂时不能基于已有文献给出可靠答案。",
            sources=[],
            evidence_map=[],
            limitations=["检索结果为空，系统未调用 chat 模型补全事实。"],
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


def _build_sources(chunks: list[RetrievedChunk]) -> list[AnswerSource]:
    reliable_chunks = [chunk for chunk in chunks if chunk.score >= MIN_RELIABLE_SCORE]
    return [
        AnswerSource(
            source_id=f"S{index + 1}",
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


def _build_messages(question: str, sources: list[AnswerSource]) -> list[dict[str, str]]:
    # Prompt 明确拆分约束、用户问题和检索上下文，避免模型把自身常识伪装成文献来源。
    system_message = (
        "你是 LitAgent 的文献问答助手。只能基于用户上传文献检索片段回答。"
        "不得编造引用、作者、年份、DOI、页码、数据来源或研究结论。"
        "如果依据不足，必须说明不足。"
        "必须输出严格 JSON，不要输出 Markdown。"
    )
    context = "\n\n".join(
        (
            f"[{source.source_id}]\n"
            f"paper_id: {source.paper_id}\n"
            f"chunk_id: {source.chunk_id}\n"
            f"section: {source.section_title or '未知章节'}\n"
            f"pages: {_format_page_range(source.source_page_start, source.source_page_end)}\n"
            f"parse_quality: {source.parse_quality}\n"
            f"score: {source.score:.3f}\n"
            f"text: {source.snippet}"
        )
        for source in sources
    )
    user_message = (
        f"用户问题：{question}\n\n"
        f"检索上下文：\n{context}\n\n"
        "请返回 JSON："
        '{"answer":"回答正文，关键事实后用 [S1] 这样的来源标记",'
        '"evidence_map":[{"claim":"关键观点","source_ids":["S1"],"confidence":"high|medium|low","note":"证据边界"}],'
        '"limitations":["证据不足或人工复核提示"]}'
    )
    return [
        {"role": "system", "content": system_message},
        {"role": "user", "content": user_message},
    ]


def _parse_answer_payload(content: str) -> ParsedAnswerPayload:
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
                    source_type="uploaded_paper",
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
    sanitized_items: list[EvidenceMapItem] = []
    for item in evidence_map:
        valid_item_source_ids = [source_id for source_id in item.source_ids if source_id in valid_source_ids]
        if not valid_item_source_ids:
            continue
        sanitized_items.append(
            EvidenceMapItem(
                claim=item.claim,
                source_type="uploaded_paper",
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
    limitations = list(dict.fromkeys(payload_limitations))
    if not evidence_map:
        limitations.append("模型未返回可校验的 evidence map，请人工复核答案与来源。")
    if any(source.parse_quality == "low" for source in sources):
        limitations.append("部分来源解析质量较低，答案需要结合原文复核。")
    return limitations


def _truncate_source_text(text: str) -> str:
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
