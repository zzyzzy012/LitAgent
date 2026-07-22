from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.models import PaperChunk, PaperEmbedding
from app.services.llm.model_provider_service import EmbeddingProviderConfig, ModelProviderError, embed_texts


class RetrievalServiceError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class RetrievedChunk:
    paper_id: str
    chunk_id: str
    chunk_index: int
    chunk_text: str
    section_title: str | None
    source_page_start: int | None
    source_page_end: int | None
    parse_quality: str
    score: float
    embedding_model: str
    embedding_dimension: int
    model_provider: str


@dataclass(frozen=True)
class RetrievalQueryResult:
    query: str
    results: list[RetrievedChunk]
    embedding_model: str
    embedding_dimension: int
    model_provider: str


def query_relevant_chunks(
    db: Session,
    query: str,
    paper_ids: list[str] | None,
    top_k: int,
    provider_config: EmbeddingProviderConfig,
) -> RetrievalQueryResult:
    # 检索时用同一 embedding provider/model/dimension 生成 query 向量，避免跨维度或跨模型相似度混算。
    normalized_query = query.strip()
    if not normalized_query:
        raise RetrievalServiceError("RETRIEVAL_QUERY_EMPTY", "请输入需要检索的问题")

    try:
        embedding_result = embed_texts([normalized_query], provider_config)
        query_vector = embedding_result.vectors[0]
        distance = PaperEmbedding.embedding.cosine_distance(query_vector).label("distance")
        statement = (
            select(PaperEmbedding, PaperChunk, distance)
            .join(PaperChunk, PaperEmbedding.chunk_id == PaperChunk.id)
            .where(
                PaperEmbedding.embedding_model == provider_config.model,
                PaperEmbedding.embedding_dimension == provider_config.dimension,
                PaperEmbedding.model_provider == provider_config.provider,
            )
            .order_by(distance.asc())
            .limit(top_k)
        )

        if paper_ids:
            # paper_ids 只限制资料范围，不会改变返回来源结构；前端仍能看到 chunk_id 和页码。
            statement = statement.where(PaperEmbedding.paper_id.in_(paper_ids))

        rows = db.execute(statement).all()
        results = [
            RetrievedChunk(
                paper_id=embedding_row.paper_id,
                chunk_id=chunk_row.id,
                chunk_index=chunk_row.chunk_index,
                chunk_text=chunk_row.chunk_text,
                section_title=chunk_row.section_title,
                source_page_start=chunk_row.source_page_start,
                source_page_end=chunk_row.source_page_end,
                parse_quality=chunk_row.parse_quality,
                score=_score_from_distance(float(distance_value)),
                embedding_model=embedding_row.embedding_model,
                embedding_dimension=embedding_row.embedding_dimension,
                model_provider=embedding_row.model_provider,
            )
            for embedding_row, chunk_row, distance_value in rows
        ]

        return RetrievalQueryResult(
            query=normalized_query,
            results=results,
            embedding_model=embedding_result.embedding_model,
            embedding_dimension=embedding_result.embedding_dimension,
            model_provider=embedding_result.model_provider,
        )
    except ModelProviderError as error:
        raise RetrievalServiceError(error.code, error.message) from error
    except OperationalError:
        raise
    except Exception as error:
        raise RetrievalServiceError("RETRIEVAL_QUERY_FAILED", "文献检索失败，请稍后重试") from error


def _score_from_distance(distance: float) -> float:
    return max(0.0, min(1.0, 1.0 - distance))
