from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
import re
from typing import Protocol
from uuid import uuid4

import pymupdf4llm
from sqlalchemy import delete, func, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import Paper, PaperChunk, PaperSection
from app.services.papers.paper_upload_service import PaperUploadError, get_paper

PARSE_STATUS_PARSED = "parsed"


class PaperChunkError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class ChunkPage(Protocol):
    page_number: int
    text: str


class ChunkSection(Protocol):
    title: str
    page_start: int | None
    page_end: int | None


@dataclass(frozen=True)
class ChunkSourceSegment:
    text: str
    section_title: str | None
    page_start: int | None
    page_end: int | None


@dataclass(frozen=True)
class ChunkSourcePage:
    page_number: int
    text: str


@dataclass(frozen=True)
class ChunkSourceSection:
    title: str
    page_start: int | None
    page_end: int | None


@dataclass(frozen=True)
class RagChunk:
    text: str
    section_title: str | None
    page_start: int | None
    page_end: int | None
    quality: str


@dataclass(frozen=True)
class PaperChunkListResult:
    paper: Paper
    chunks: list[PaperChunk]
    total: int
    limit: int
    offset: int


@dataclass(frozen=True)
class PaperChunkBuildResult:
    paper: Paper
    chunks: list[PaperChunk]
    total: int


def build_rag_chunks_from_pages(pages: list[ChunkPage], sections: list[ChunkSection]) -> list[RagChunk]:
    # 从页级文本构造 chunk 时先绑定章节和页码，后续回答来源才能追溯到原 PDF 位置。
    segments: list[ChunkSourceSegment] = []
    for page in pages:
        section_title = _section_for_page(sections=sections, page_number=page.page_number)
        segments.append(
            ChunkSourceSegment(
                text=page.text,
                section_title=section_title,
                page_start=page.page_number,
                page_end=page.page_number,
            )
        )

    return build_rag_chunks(segments)


def build_rag_chunks(segments: list[ChunkSourceSegment]) -> list[RagChunk]:
    # 先按段落清洗，再按目标长度合并，尽量减少把半句或跨章节内容塞进同一个 RAG chunk。
    paragraphs = _segments_to_paragraphs(segments)
    chunks = _chunk_text_by_paragraphs(
        paragraphs=paragraphs,
        min_chars=settings.rag_chunk_min_chars,
        target_chars=settings.rag_chunk_target_chars,
        max_chars=settings.rag_chunk_max_chars,
        overlap_chars=settings.rag_chunk_overlap_chars,
    )
    if not chunks:
        raise PaperChunkError("PAPER_CHUNK_EMPTY_TEXT", "已解析文本为空，无法生成 RAG 片段")

    return chunks


def rebuild_paper_chunks(db: Session, paper_id: str) -> PaperChunkBuildResult:
    # 重新切分始终从原始 PDF 页级文本开始，避免基于旧 chunk 反复切分导致 overlap 叠加。
    paper = _get_parsed_paper(db=db, paper_id=paper_id)

    try:
        sections = _list_sections(db=db, paper_id=paper_id)
        pages = _extract_pdf_pages(_resolve_upload_path(paper.storage_key))
        rag_chunks = build_rag_chunks_from_pages(pages=pages, sections=_source_sections_from_rows(sections))
        chunk_rows = replace_paper_chunks(db=db, paper=paper, sections=sections, chunks=rag_chunks)
        paper.chunk_count = len(chunk_rows)
        paper.updated_at = datetime.now(UTC)
        db.add(paper)
        db.commit()
        db.refresh(paper)
        return PaperChunkBuildResult(paper=paper, chunks=chunk_rows, total=len(chunk_rows))
    except PaperChunkError:
        raise
    except OperationalError:
        db.rollback()
        raise
    except Exception as error:
        db.rollback()
        raise PaperChunkError("PAPER_CHUNK_FAILED", "文档切分失败，请稍后重试") from error


def list_paper_chunks(db: Session, paper_id: str, limit: int, offset: int) -> PaperChunkListResult:
    paper = _get_parsed_paper(db=db, paper_id=paper_id)
    normalized_limit = min(max(limit, 1), 100)
    normalized_offset = max(offset, 0)

    total = db.scalar(select(func.count()).select_from(PaperChunk).where(PaperChunk.paper_id == paper_id)) or 0
    chunks = list(
        db.scalars(
            select(PaperChunk)
            .where(PaperChunk.paper_id == paper_id)
            .order_by(PaperChunk.chunk_index.asc())
            .limit(normalized_limit)
            .offset(normalized_offset)
        )
    )

    return PaperChunkListResult(
        paper=paper,
        chunks=chunks,
        total=total,
        limit=normalized_limit,
        offset=normalized_offset,
    )


def replace_paper_chunks(
    db: Session,
    paper: Paper,
    sections: list[PaperSection],
    chunks: list[RagChunk],
) -> list[PaperChunk]:
    # chunk 行是 RAG 和引用追踪的核心数据，必须保留 paper、section、页码和解析质量。
    db.execute(delete(PaperChunk).where(PaperChunk.paper_id == paper.id))

    section_id_by_title = {section.title: section.id for section in sections}
    chunk_rows = [
        PaperChunk(
            id=str(uuid4()),
            paper_id=paper.id,
            section_id=section_id_by_title.get(chunk.section_title or ""),
            chunk_index=index,
            section_title=chunk.section_title,
            chunk_text=chunk.text,
            source_page_start=chunk.page_start,
            source_page_end=chunk.page_end,
            parse_quality=chunk.quality,
        )
        for index, chunk in enumerate(chunks)
    ]
    db.add_all(chunk_rows)
    db.flush()
    return chunk_rows


def assess_chunk_quality(text: str, page_start: int | None, page_end: int | None) -> str:
    # 质量评估只判断文本是否足够长、是否有页码和明显乱码，用于提示人工复核风险。
    compact = re.sub(r"\s+", "", text)
    if len(compact) < settings.rag_chunk_min_chars:
        return "low"
    if page_start is None or page_end is None:
        return "low"

    replacement_ratio = text.count("\ufffd") / max(len(text), 1)
    if replacement_ratio > 0.02:
        return "low"
    if len(compact) < settings.rag_chunk_target_chars * 0.55:
        return "medium"

    return "high"


def _get_parsed_paper(db: Session, paper_id: str) -> Paper:
    try:
        paper = get_paper(db=db, paper_id=paper_id)
    except PaperUploadError as error:
        raise PaperChunkError(error.code, error.message) from error

    if paper.parse_status != PARSE_STATUS_PARSED:
        raise PaperChunkError("PAPER_NOT_PARSED", "资料尚未完成解析，请先解析后再切分")

    return paper


def _list_sections(db: Session, paper_id: str) -> list[PaperSection]:
    return list(
        db.scalars(
            select(PaperSection)
            .where(PaperSection.paper_id == paper_id)
            .order_by(PaperSection.section_index.asc())
        )
    )


def _segments_to_paragraphs(segments: list[ChunkSourceSegment]) -> list[ChunkSourceSegment]:
    paragraphs: list[ChunkSourceSegment] = []
    for segment in segments:
        text = _normalize_text(segment.text)
        if not text:
            continue

        for paragraph in re.split(r"\n{2,}", text):
            normalized_paragraph = _normalize_text(paragraph)
            if not normalized_paragraph:
                continue

            paragraphs.extend(_split_long_paragraph(segment=segment, text=normalized_paragraph))

    return paragraphs


def _chunk_text_by_paragraphs(
    paragraphs: list[ChunkSourceSegment],
    min_chars: int,
    target_chars: int,
    max_chars: int,
    overlap_chars: int,
) -> list[RagChunk]:
    # 切分以章节边界优先，其次才看长度；这样 evidence map 不会轻易把两个章节混为一个来源。
    chunks: list[RagChunk] = []
    current_parts: list[ChunkSourceSegment] = []
    current_section_title: str | None = None

    for index, paragraph in enumerate(paragraphs):
        section_changed = current_parts and paragraph.section_title != current_section_title
        next_length = _parts_length(current_parts) + len(paragraph.text) + 2
        should_flush = current_parts and (
            section_changed or (next_length > max_chars and _parts_length(current_parts) >= min_chars)
        )

        if should_flush:
            emitted = _emit_chunk(current_parts)
            chunks.append(emitted)
            # overlap 只在同一章节内保留，避免把上一章节内容带入下一章节的 RAG 来源。
            current_parts = [] if section_changed else _overlap_parts(emitted, overlap_chars)
            current_section_title = current_parts[0].section_title if current_parts else None

        if not current_parts:
            current_section_title = paragraph.section_title

        current_parts.append(paragraph)

        if _parts_length(current_parts) >= target_chars:
            emitted = _emit_chunk(current_parts)
            chunks.append(emitted)
            current_parts = _overlap_parts(emitted, overlap_chars) if index < len(paragraphs) - 1 else []
            current_section_title = current_parts[0].section_title if current_parts else None

    if current_parts:
        chunks.append(_emit_chunk(current_parts))

    return [chunk for chunk in chunks if chunk.text.strip()]


def _emit_chunk(parts: list[ChunkSourceSegment]) -> RagChunk:
    text = "\n\n".join(part.text for part in parts).strip()
    page_starts = [part.page_start for part in parts if part.page_start is not None]
    page_ends = [part.page_end for part in parts if part.page_end is not None]
    page_start = min(page_starts) if page_starts else None
    page_end = max(page_ends) if page_ends else None
    section_title = parts[0].section_title if parts else None

    return RagChunk(
        text=text,
        section_title=section_title,
        page_start=page_start,
        page_end=page_end,
        quality=assess_chunk_quality(text=text, page_start=page_start, page_end=page_end),
    )


def _overlap_parts(chunk: RagChunk, overlap_chars: int) -> list[ChunkSourceSegment]:
    if overlap_chars <= 0:
        return []

    tail = _tail_text(chunk.text, overlap_chars)
    if not tail:
        return []

    return [
        ChunkSourceSegment(
            text=tail,
            section_title=chunk.section_title,
            page_start=chunk.page_start,
            page_end=chunk.page_end,
        )
    ]


def _split_long_paragraph(segment: ChunkSourceSegment, text: str) -> list[ChunkSourceSegment]:
    if len(text) <= settings.rag_chunk_max_chars:
        return [
            ChunkSourceSegment(
                text=text,
                section_title=segment.section_title,
                page_start=segment.page_start,
                page_end=segment.page_end,
            )
        ]

    pieces: list[ChunkSourceSegment] = []
    start = 0
    step = max(settings.rag_chunk_max_chars - settings.rag_chunk_overlap_chars, 1)
    while start < len(text):
        piece = text[start : start + settings.rag_chunk_max_chars].strip()
        if piece:
            pieces.append(
                ChunkSourceSegment(
                    text=piece,
                    section_title=segment.section_title,
                    page_start=segment.page_start,
                    page_end=segment.page_end,
                )
            )
        start += step

    return pieces


def _section_for_page(sections: list[ChunkSection], page_number: int) -> str | None:
    for section in sections:
        start = section.page_start or page_number
        end = section.page_end or start
        if start <= page_number <= end:
            return section.title

    return sections[-1].title if sections else None


def _source_sections_from_rows(sections: list[PaperSection]) -> list[ChunkSourceSection]:
    return [
        ChunkSourceSection(
            title=section.title,
            page_start=section.source_page_start,
            page_end=section.source_page_end,
        )
        for section in sections
    ]


def _resolve_upload_path(storage_key: str) -> Path:
    storage_root = Path(settings.upload_storage_dir).resolve()
    key_path = Path(storage_key)
    parts = key_path.parts[1:] if key_path.parts and key_path.parts[0] == "uploads" else key_path.parts
    target_path = storage_root.joinpath(*parts).resolve()

    if not target_path.is_relative_to(storage_root):
        raise PaperChunkError("INVALID_STORAGE_PATH", "资料存储路径无效")
    if not target_path.exists():
        raise PaperChunkError("PAPER_FILE_NOT_FOUND", "资料原始文件不存在")

    return target_path


def _extract_pdf_pages(file_path: Path) -> list[ChunkSourcePage]:
    # 重新切分必须回到页级文本，避免基于旧 chunk 反复切分导致 overlap 不断叠加。
    page_chunks = pymupdf4llm.to_markdown(str(file_path), page_chunks=True, write_images=False, ignore_images=True)
    pages: list[ChunkSourcePage] = []
    for index, page in enumerate(page_chunks):
        if not isinstance(page, dict):
            continue

        metadata = page.get("metadata")
        page_number = index + 1
        if isinstance(metadata, dict) and isinstance(metadata.get("page"), int):
            page_number = int(metadata["page"])

        text = str(page.get("text") or "").strip()
        pages.append(ChunkSourcePage(page_number=page_number, text=text))

    return pages


def _parts_length(parts: list[ChunkSourceSegment]) -> int:
    return sum(len(part.text) for part in parts)


def _tail_text(text: str, overlap_chars: int) -> str:
    compact_text = text.strip()
    if len(compact_text) <= overlap_chars:
        return compact_text

    tail = compact_text[-overlap_chars:]
    first_space = tail.find(" ")
    return tail[first_space + 1 :].strip() if first_space >= 0 else tail.strip()


def _normalize_text(value: str) -> str:
    lines = [line.rstrip() for line in value.splitlines()]
    return "\n".join(lines).strip()
