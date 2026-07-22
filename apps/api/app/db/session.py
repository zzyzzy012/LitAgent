from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

"""数据库连接和 session 工厂。

后续 pgvector、事务边界和连接池策略都从这一层统一调整，
route/service 通过 `get_db` 获取短生命周期 session。
"""

engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    connect_args={"connect_timeout": 3},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI 数据库依赖：每次请求创建 session，并在响应后关闭连接。"""

    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
