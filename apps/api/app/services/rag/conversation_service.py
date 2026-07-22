from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import func, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.models import QaConversation, QaMessage, QaMessageEvidenceItem, QaMessageSource
from app.schemas.qa import AnswerRetrievalMetadataResponse, AnswerSourceResponse, EvidenceMapItemResponse
from app.schemas.qa_conversations import (
    CreateQaMessageRequest,
    QaConversationSummaryResponse,
    QaMessageResponse,
)
from app.services.llm.model_provider_service import ModelProviderError
from app.services.models.provider_config_service import (
    ProviderConfigError,
    resolve_chat_provider_config,
    resolve_embedding_provider_config,
    resolve_web_search_config,
)
from app.services.rag.answer_service import AnswerServiceError, LiteratureAnswerResult, answer_literature_question
from app.services.rag.retrieval_service import RetrievalServiceError
from app.services.search.search_service import WebSearchServiceError

DEFAULT_CONVERSATION_TITLE = "新会话"
MAX_TITLE_LENGTH = 200
STALE_GENERATING_SECONDS = 180


class QaConversationError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def list_qa_conversations(db: Session) -> list[QaConversationSummaryResponse]:
    # 列表读取前先收口超时生成中的消息，让历史会话不会长期停留在“生成中”。
    _mark_stale_generating_messages_failed(db=db)
    conversations = db.scalars(
        select(QaConversation).order_by(QaConversation.updated_at.desc())
    ).all()
    return [_conversation_summary(db=db, conversation=conversation) for conversation in conversations]


def create_qa_conversation(db: Session, title: str | None = None) -> QaConversationSummaryResponse:
    normalized_title = _normalize_title(title)
    conversation = QaConversation(
        id=str(uuid4()),
        title=normalized_title,
        status="active",
    )
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return _conversation_summary(db=db, conversation=conversation)


def update_qa_conversation(db: Session, conversation_id: str, title: str) -> QaConversationSummaryResponse:
    conversation = _get_conversation(db=db, conversation_id=conversation_id)
    normalized_title = _normalize_title(title)
    if normalized_title == DEFAULT_CONVERSATION_TITLE and not title.strip():
        raise QaConversationError("QA_CONVERSATION_TITLE_EMPTY", "会话标题不能为空")

    conversation.title = normalized_title
    conversation.updated_at = datetime.now(UTC)
    db.commit()
    db.refresh(conversation)
    return _conversation_summary(db=db, conversation=conversation)


def delete_qa_conversation(db: Session, conversation_id: str) -> str:
    conversation = _get_conversation(db=db, conversation_id=conversation_id)
    db.delete(conversation)
    db.commit()
    return conversation_id


def get_qa_conversation_detail(db: Session, conversation_id: str) -> tuple[QaConversationSummaryResponse, list[QaMessageResponse]]:
    conversation = _get_conversation(db=db, conversation_id=conversation_id)
    _mark_stale_generating_messages_failed(db=db, conversation_id=conversation_id)
    db.refresh(conversation)
    messages = db.scalars(
        select(QaMessage)
        .where(QaMessage.conversation_id == conversation_id)
        .order_by(QaMessage.created_at.asc())
    ).all()
    return _conversation_summary(db=db, conversation=conversation), [_message_response(db=db, message=message) for message in messages]


def create_qa_message(
    db: Session,
    conversation_id: str,
    payload: CreateQaMessageRequest,
) -> tuple[QaConversationSummaryResponse, list[QaMessageResponse]]:
    """创建一轮会话消息并执行 RAG 生成。

    一次提问会先落库 user 消息和 generating assistant 占位，再执行 RAG 与模型调用；
    这样即使请求中断，也能在下一次读取时把未完成回答标记为失败。
    """

    conversation = _get_conversation(db=db, conversation_id=conversation_id)
    normalized_question = payload.question.strip()
    if not normalized_question:
        raise QaConversationError("QA_MESSAGE_EMPTY", "请输入需要回答的问题")

    now = datetime.now(UTC)
    had_messages = _count_messages(db=db, conversation_id=conversation_id) > 0
    user_message = QaMessage(
        id=str(uuid4()),
        conversation_id=conversation_id,
        role="user",
        content=normalized_question,
        status="completed",
        web_search_enabled=payload.web_search_enabled,
        web_search_query=normalized_question if payload.web_search_enabled else None,
        created_at=now,
        updated_at=now,
    )
    assistant_message = QaMessage(
        id=str(uuid4()),
        conversation_id=conversation_id,
        role="assistant",
        content="",
        status="generating",
        web_search_enabled=payload.web_search_enabled,
        web_search_query=normalized_question if payload.web_search_enabled else None,
        top_k=payload.top_k,
        embedding_config_id=payload.embedding_config_id,
        chat_config_id=payload.chat_config_id,
        created_at=now,
        updated_at=now,
    )
    db.add_all([user_message, assistant_message])
    _touch_conversation(conversation=conversation, now=now)
    if not had_messages and conversation.title == DEFAULT_CONVERSATION_TITLE:
        conversation.title = _title_from_question(normalized_question)
    db.commit()

    try:
        # 联网搜索 query 固定使用用户原问题，避免把额外搜索词或草稿内容发送给第三方搜索服务。
        embedding_provider_config = resolve_embedding_provider_config(db=db, config_id=payload.embedding_config_id)
        chat_provider_config = resolve_chat_provider_config(db=db, config_id=payload.chat_config_id)
        resolved_search_config = resolve_web_search_config(
            db=db,
            enabled=payload.web_search_enabled,
            query=normalized_question if payload.web_search_enabled else None,
            config_id=payload.web_search_config_id,
            count=payload.web_search_count,
            timeout_seconds=payload.web_search_timeout_seconds,
        )
        answer_result = answer_literature_question(
            db=db,
            question=normalized_question,
            paper_ids=payload.paper_ids,
            top_k=payload.top_k,
            embedding_provider_config=embedding_provider_config,
            chat_provider_config=chat_provider_config,
            web_search_config=resolved_search_config.config if resolved_search_config else None,
        )
        _complete_assistant_message(db=db, message=assistant_message, answer_result=answer_result)
    except OperationalError:
        raise
    except (
        ProviderConfigError,
        RetrievalServiceError,
        AnswerServiceError,
        ModelProviderError,
        WebSearchServiceError,
    ) as error:
        _fail_assistant_message(
            db=db,
            message=assistant_message,
            code=error.code,
            message_text=error.message,
        )
    except Exception:
        _fail_assistant_message(
            db=db,
            message=assistant_message,
            code="QA_GENERATION_FAILED",
            message_text="回答生成失败，请稍后重试。",
        )

    return get_qa_conversation_detail(db=db, conversation_id=conversation_id)


def _complete_assistant_message(db: Session, message: QaMessage, answer_result: LiteratureAnswerResult) -> None:
    # 完成回答时保存答案、检索元数据、来源快照和 evidence map，历史会话刷新后仍能复核当时依据。
    now = datetime.now(UTC)
    message.content = answer_result.answer
    message.status = "completed"
    message.retrieval_metadata = answer_result.retrieval.__dict__
    message.limitations = answer_result.limitations
    message.error_code = None
    message.error_message = None
    message.updated_at = now

    # 回答来源保存为快照，确保后续刷新历史会话时仍能复核当时使用的文献片段和联网结果。
    db.add_all(
        [
            QaMessageSource(
                id=str(uuid4()),
                message_id=message.id,
                source_id=source.source_id,
                source_type=source.source_type,
                paper_id=source.paper_id,
                chunk_id=source.chunk_id,
                chunk_index=source.chunk_index,
                section_title=source.section_title,
                source_page_start=source.source_page_start,
                source_page_end=source.source_page_end,
                parse_quality=source.parse_quality,
                score=source.score,
                snippet=source.snippet,
                title=source.title,
                url=source.url,
                source_name=source.source_name,
                accessed_at=source.accessed_at,
                rank=source.rank,
            )
            for source in answer_result.sources
        ]
    )
    db.add_all(
        [
            QaMessageEvidenceItem(
                id=str(uuid4()),
                message_id=message.id,
                claim=item.claim,
                source_type=item.source_type,
                source_ids=item.source_ids,
                confidence=item.confidence,
                note=item.note,
            )
            for item in answer_result.evidence_map
        ]
    )
    conversation = _get_conversation(db=db, conversation_id=message.conversation_id)
    _touch_conversation(conversation=conversation, now=now)
    db.commit()


def _fail_assistant_message(db: Session, message: QaMessage, code: str, message_text: str) -> None:
    # 失败消息保留错误码和友好错误，不保存半截模型输出，避免用户误以为是不完整但可引用的答案。
    now = datetime.now(UTC)
    message.content = ""
    message.status = "failed"
    message.error_code = code
    message.error_message = message_text
    message.updated_at = now
    conversation = _get_conversation(db=db, conversation_id=message.conversation_id)
    _touch_conversation(conversation=conversation, now=now)
    db.commit()


def _mark_stale_generating_messages_failed(db: Session, conversation_id: str | None = None) -> None:
    cutoff = datetime.now(UTC) - timedelta(seconds=STALE_GENERATING_SECONDS)
    query = select(QaMessage).where(
        QaMessage.role == "assistant",
        QaMessage.status == "generating",
        QaMessage.updated_at < cutoff,
    )
    if conversation_id is not None:
        query = query.where(QaMessage.conversation_id == conversation_id)

    stale_messages = db.scalars(query).all()
    if not stale_messages:
        return

    now = datetime.now(UTC)
    touched_conversation_ids = set()
    for message in stale_messages:
        # 生成消息会先落库再调用外部模型；后端重启或请求中断时，需要把旧 generating 收口为可见失败态。
        message.content = ""
        message.status = "failed"
        message.error_code = "QA_GENERATION_INTERRUPTED"
        message.error_message = "回答生成已中断或超时，请重新提问。"
        message.updated_at = now
        touched_conversation_ids.add(message.conversation_id)

    conversations = db.scalars(
        select(QaConversation).where(QaConversation.id.in_(touched_conversation_ids))
    ).all()
    for conversation in conversations:
        _touch_conversation(conversation=conversation, now=now)

    db.commit()


def _get_conversation(db: Session, conversation_id: str) -> QaConversation:
    conversation = db.get(QaConversation, conversation_id)
    if conversation is None:
        raise QaConversationError("QA_CONVERSATION_NOT_FOUND", "会话不存在")
    return conversation


def _conversation_summary(db: Session, conversation: QaConversation) -> QaConversationSummaryResponse:
    return QaConversationSummaryResponse(
        id=conversation.id,
        title=conversation.title,
        status=conversation.status,
        last_message_at=conversation.last_message_at,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        message_count=_count_messages(db=db, conversation_id=conversation.id),
    )


def _message_response(db: Session, message: QaMessage) -> QaMessageResponse:
    # 响应消息时重新组装来源和 evidence map 快照，前端不需要再查多张表。
    sources = db.scalars(
        select(QaMessageSource)
        .where(QaMessageSource.message_id == message.id)
        .order_by(QaMessageSource.created_at.asc())
    ).all()
    evidence_items = db.scalars(
        select(QaMessageEvidenceItem)
        .where(QaMessageEvidenceItem.message_id == message.id)
        .order_by(QaMessageEvidenceItem.created_at.asc())
    ).all()
    return QaMessageResponse(
        id=message.id,
        conversation_id=message.conversation_id,
        role=message.role,
        content=message.content,
        status=message.status,
        web_search_enabled=message.web_search_enabled,
        web_search_query=message.web_search_query,
        top_k=message.top_k,
        embedding_config_id=message.embedding_config_id,
        chat_config_id=message.chat_config_id,
        retrieval=AnswerRetrievalMetadataResponse(**message.retrieval_metadata) if message.retrieval_metadata else None,
        limitations=message.limitations or [],
        error_code=message.error_code,
        error_message=message.error_message,
        sources=[AnswerSourceResponse.model_validate(source, from_attributes=True) for source in sources],
        evidence_map=[EvidenceMapItemResponse.model_validate(item, from_attributes=True) for item in evidence_items],
        created_at=message.created_at,
        updated_at=message.updated_at,
    )


def _count_messages(db: Session, conversation_id: str) -> int:
    return db.scalar(
        select(func.count(QaMessage.id)).where(QaMessage.conversation_id == conversation_id)
    ) or 0


def _normalize_title(title: str | None) -> str:
    if title and title.strip():
        return title.strip()[:MAX_TITLE_LENGTH]
    return DEFAULT_CONVERSATION_TITLE


def _title_from_question(question: str) -> str:
    normalized_question = " ".join(question.split())
    if len(normalized_question) <= 32:
        return normalized_question
    return f"{normalized_question[:32]}..."


def _touch_conversation(conversation: QaConversation, now: datetime) -> None:
    conversation.last_message_at = now
    conversation.updated_at = now
