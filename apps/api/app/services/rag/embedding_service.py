from dataclasses import dataclass
from uuid import uuid4

from sqlalchemy import delete, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.models import Paper, PaperChunk, PaperEmbedding
from app.services.llm.model_provider_service import EmbeddingProviderConfig, ModelProviderError, embed_texts
from app.services.papers.paper_upload_service import PaperUploadError, get_paper

PARSE_STATUS_PARSED = "parsed"


class EmbeddingServiceError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class PaperEmbeddingBuildResult:
    paper_id: str
    embedded_count: int
    skipped_count: int
    embedding_model: str
    embedding_dimension: int
    model_provider: str


def build_paper_embeddings(
    db: Session,
    paper_id: str,
    provider_config: EmbeddingProviderConfig,
) -> PaperEmbeddingBuildResult:
    # embedding 入库只处理已解析并已切分的资料，向量表保存模型和维度，避免不同配置混用。
    paper = _get_parsed_paper(db=db, paper_id=paper_id)
    chunks = _list_chunks(db=db, paper_id=paper.id)
    if not chunks:
        raise EmbeddingServiceError("PAPER_CHUNKS_NOT_FOUND", "资料没有可入库的文档片段，请先完成解析和切分")

    chunks_to_embed = [chunk for chunk in chunks if chunk.chunk_text.strip()]
    skipped_count = len(chunks) - len(chunks_to_embed)
    if not chunks_to_embed:
        raise EmbeddingServiceError("PAPER_CHUNKS_NOT_FOUND", "资料片段为空，无法生成向量")

    try:
        embedding_result = embed_texts([chunk.chunk_text for chunk in chunks_to_embed], provider_config)
        # 同一 paper、provider、model 重新入库前先删除旧向量，保证检索只命中当前这套配置的数据。
        db.execute(
            delete(PaperEmbedding).where(
                PaperEmbedding.paper_id == paper.id,
                PaperEmbedding.embedding_model == provider_config.model,
                PaperEmbedding.model_provider == provider_config.provider,
            )
        )

        rows = [
            PaperEmbedding(
                id=str(uuid4()),
                paper_id=paper.id,
                chunk_id=chunk.id,
                embedding=vector,
                embedding_model=embedding_result.embedding_model,
                embedding_dimension=embedding_result.embedding_dimension,
                model_provider=embedding_result.model_provider,
            )
            for chunk, vector in zip(chunks_to_embed, embedding_result.vectors, strict=True)
        ]
        db.add_all(rows)
        db.commit()

        return PaperEmbeddingBuildResult(
            paper_id=paper.id,
            embedded_count=len(rows),
            skipped_count=skipped_count,
            embedding_model=embedding_result.embedding_model,
            embedding_dimension=embedding_result.embedding_dimension,
            model_provider=embedding_result.model_provider,
        )
    except ModelProviderError as error:
        db.rollback()
        raise EmbeddingServiceError(error.code, error.message) from error
    except OperationalError:
        db.rollback()
        raise
    except Exception as error:
        db.rollback()
        raise EmbeddingServiceError("EMBEDDING_BUILD_FAILED", "文献向量入库失败，请稍后重试") from error


def _get_parsed_paper(db: Session, paper_id: str) -> Paper:
    try:
        paper = get_paper(db=db, paper_id=paper_id)
    except PaperUploadError as error:
        raise EmbeddingServiceError(error.code, error.message) from error

    if paper.parse_status != PARSE_STATUS_PARSED:
        raise EmbeddingServiceError("PAPER_NOT_PARSED", "资料尚未完成解析，请先解析和切分后再生成向量")

    return paper


def _list_chunks(db: Session, paper_id: str) -> list[PaperChunk]:
    return list(
        db.scalars(
            select(PaperChunk)
            .where(PaperChunk.paper_id == paper_id)
            .order_by(PaperChunk.chunk_index.asc())
        )
    )
