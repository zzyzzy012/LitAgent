from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.model_configs import (
    ModelConfigCreateRequest,
    ModelConfigListResponse,
    ModelConfigResponse,
    ModelConfigUpdateRequest,
    ProviderCatalogResponse,
)
from app.services.models.provider_config_service import (
    ProviderConfigError,
    create_model_config,
    list_model_configs,
    list_provider_catalog,
    set_default_model_config,
    update_model_config,
)

router = APIRouter(prefix="/model-configs", tags=["model-configs"])


# provider 目录是前端表单预设，不代表用户已经配置了这些供应商的密钥。
@router.get("/providers", response_model=ProviderCatalogResponse)
def get_provider_catalog() -> ProviderCatalogResponse:
    return ProviderCatalogResponse(providers=list_provider_catalog())


@router.get("", response_model=ModelConfigListResponse)
def get_model_configs(
    usage_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> ModelConfigListResponse:
    try:
        return ModelConfigListResponse(configs=list_model_configs(db=db, usage_type=usage_type))
    except OperationalError as error:
        raise _database_unavailable_error() from error


# 创建模型配置时 API Key 会交给 service 加密保存，route 不读取、不记录也不回显明文。
@router.post("", response_model=ModelConfigResponse, status_code=status.HTTP_201_CREATED)
def create_config(
    payload: ModelConfigCreateRequest,
    db: Session = Depends(get_db),
) -> ModelConfigResponse:
    try:
        return create_model_config(db=db, payload=payload)
    except ProviderConfigError as error:
        raise _provider_config_http_error(error) from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "MODEL_CONFIG_DUPLICATED", "message": "同一用途下已存在相同 provider 和 model 的配置"},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


# 更新配置时空 API Key 表示保留旧密钥，避免用户看不到明文时被迫重复输入。
@router.patch("/{config_id}", response_model=ModelConfigResponse)
def update_config(
    config_id: str,
    payload: ModelConfigUpdateRequest,
    db: Session = Depends(get_db),
) -> ModelConfigResponse:
    try:
        return update_model_config(db=db, config_id=config_id, payload=payload)
    except ProviderConfigError as error:
        raise _provider_config_http_error(error) from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "MODEL_CONFIG_DUPLICATED", "message": "同一用途下已存在相同 provider 和 model 的配置"},
        ) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


@router.post("/{config_id}/default", response_model=ModelConfigResponse)
def set_default_config(
    config_id: str,
    db: Session = Depends(get_db),
) -> ModelConfigResponse:
    try:
        return set_default_model_config(db=db, config_id=config_id)
    except ProviderConfigError as error:
        raise _provider_config_http_error(error) from error
    except OperationalError as error:
        raise _database_unavailable_error() from error


def _provider_config_http_error(error: ProviderConfigError) -> HTTPException:
    return HTTPException(
        status_code=_status_code_for_error(error.code),
        detail={"code": error.code, "message": error.message},
    )


def _database_unavailable_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "code": "DATABASE_UNAVAILABLE",
            "message": "数据库暂不可用，请确认 PostgreSQL 已启动并已执行 model_configs 表迁移",
        },
    )


def _status_code_for_error(code: str) -> int:
    if code == "MODEL_CONFIG_NOT_FOUND":
        return status.HTTP_404_NOT_FOUND
    if code == "MODEL_CONFIG_DUPLICATED":
        return status.HTTP_409_CONFLICT
    return status.HTTP_400_BAD_REQUEST
