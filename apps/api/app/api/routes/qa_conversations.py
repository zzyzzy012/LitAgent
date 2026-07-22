from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.qa_conversations import (
    CreateQaConversationRequest,
    CreateQaMessageRequest,
    QaConversationCreateResponse,
    QaConversationDeleteResponse,
    QaConversationDetailResponse,
    QaConversationListResponse,
    QaConversationMessageCreateResponse,
    QaConversationUpdateResponse,
    UpdateQaConversationRequest,
)
from app.services.llm.model_provider_service import ModelProviderError
from app.services.models.provider_config_service import ProviderConfigError
from app.services.rag.answer_service import AnswerServiceError
from app.services.rag.conversation_service import (
    QaConversationError,
    create_qa_conversation,
    create_qa_message,
    delete_qa_conversation,
    get_qa_conversation_detail,
    list_qa_conversations,
    update_qa_conversation,
)
from app.services.rag.retrieval_service import RetrievalServiceError
from app.services.search.search_service import WebSearchServiceError

router = APIRouter(prefix="/qa-conversations", tags=["qa-conversations"])


# 会话列表会顺手收口超时的 generating 消息，避免前端长期看到卡住的回答。
@router.get("", response_model=QaConversationListResponse)
def get_conversations(db: Session = Depends(get_db)) -> QaConversationListResponse:
    try:
        return QaConversationListResponse(conversations=list_qa_conversations(db=db))
    except OperationalError as error:
        raise _database_unavailable_error() from error


@router.post("", response_model=QaConversationCreateResponse, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: CreateQaConversationRequest,
    db: Session = Depends(get_db),
) -> QaConversationCreateResponse:
    try:
        return QaConversationCreateResponse(conversation=create_qa_conversation(db=db, title=payload.title))
    except OperationalError as error:
        raise _database_unavailable_error() from error


@router.get("/{conversation_id}", response_model=QaConversationDetailResponse)
def get_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
) -> QaConversationDetailResponse:
    try:
        conversation, messages = get_qa_conversation_detail(db=db, conversation_id=conversation_id)
        return QaConversationDetailResponse(conversation=conversation, messages=messages)
    except QaConversationError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


@router.patch("/{conversation_id}", response_model=QaConversationUpdateResponse)
def update_conversation(
    conversation_id: str,
    payload: UpdateQaConversationRequest,
    db: Session = Depends(get_db),
) -> QaConversationUpdateResponse:
    try:
        conversation = update_qa_conversation(db=db, conversation_id=conversation_id, title=payload.title)
        return QaConversationUpdateResponse(conversation=conversation)
    except QaConversationError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


@router.delete("/{conversation_id}", response_model=QaConversationDeleteResponse)
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
) -> QaConversationDeleteResponse:
    try:
        deleted_conversation_id = delete_qa_conversation(db=db, conversation_id=conversation_id)
        return QaConversationDeleteResponse(conversation_id=deleted_conversation_id, deleted=True)
    except QaConversationError as error:
        raise HTTPException(
            status_code=_status_code_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


# 创建消息是会话问答的主入口：route 只传递请求体，检索、搜索、模型调用和快照保存都在 service 中完成。
@router.post("/{conversation_id}/messages", response_model=QaConversationMessageCreateResponse)
def create_message(
    conversation_id: str,
    payload: CreateQaMessageRequest,
    db: Session = Depends(get_db),
) -> QaConversationMessageCreateResponse:
    try:
        conversation, messages = create_qa_message(db=db, conversation_id=conversation_id, payload=payload)
        return QaConversationMessageCreateResponse(conversation=conversation, messages=messages)
    except (
        QaConversationError,
        ProviderConfigError,
        RetrievalServiceError,
        AnswerServiceError,
        ModelProviderError,
        WebSearchServiceError,
    ) as error:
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
            "message": "数据库暂不可用，请确认 PostgreSQL 已启动并已执行 qa 会话表迁移",
        },
    )


def _status_code_for_error(code: str) -> int:
    if code == "QA_CONVERSATION_NOT_FOUND":
        return status.HTTP_404_NOT_FOUND
    if code in {
        "WEB_SEARCH_PROVIDER_FAILED",
        "WEB_SEARCH_RESPONSE_INVALID",
        "EMBEDDING_PROVIDER_FAILED",
        "CHAT_PROVIDER_FAILED",
    }:
        return status.HTTP_502_BAD_GATEWAY
    if code in {
        "ANSWER_GENERATION_FAILED",
        "EMBEDDING_DIMENSION_MISMATCH",
        "RETRIEVAL_QUERY_FAILED",
    }:
        return status.HTTP_500_INTERNAL_SERVER_ERROR
    return status.HTTP_400_BAD_REQUEST
