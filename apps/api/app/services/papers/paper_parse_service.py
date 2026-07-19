from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
import re
from uuid import uuid4

import pymupdf4llm
from sqlalchemy import delete, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import Paper, PaperChunk, PaperSection
from app.services.papers.paper_upload_service import PaperUploadError, get_paper

PARSE_STATUS_NOT_PARSED = "not_parsed"
PARSE_STATUS_PARSING = "parsing"
PARSE_STATUS_PARSED = "parsed"
PARSE_STATUS_FAILED = "parse_failed"


class PaperParseError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class ParsedPage:
    page_number: int
    text: str


@dataclass(frozen=True)
class ParsedSection:
    title: str
    page_start: int | None
    page_end: int | None


@dataclass(frozen=True)
class ParsedChunk:
    text: str
    section_title: str | None
    page_start: int | None
    page_end: int | None
    quality: str


@dataclass(frozen=True)
class PaperParseResult:
    paper: Paper
    sections: list[PaperSection]
    chunks: list[PaperChunk]


def parse_paper(db: Session, paper_id: str) -> Paper:
    paper = _get_pdf_paper(db=db, paper_id=paper_id)

    try:
        _mark_parsing(db=db, paper=paper)
        file_path = _resolve_upload_path(paper.storage_key)
        pages = _extract_pdf_pages(file_path)
        markdown = "\n\n".join(page.text for page in pages if page.text.strip())
        if not markdown.strip():
            raise PaperParseError("PAPER_PARSE_EMPTY_TEXT", "PDF 未提取到可用文本，可能是扫描版或受保护文件")

        sections = _extract_sections(pages)
        chunks = _build_chunks(pages=pages, sections=sections)
        if not chunks:
            raise PaperParseError("PAPER_PARSE_EMPTY_TEXT", "PDF 文本不足，无法生成可追踪片段")

        parsed_storage_key = _write_parsed_markdown(paper_id=paper.id, markdown=markdown)
        _replace_parse_rows(db=db, paper=paper, sections=sections, chunks=chunks)
        paper.parse_status = PARSE_STATUS_PARSED
        paper.parse_quality = _overall_quality(chunks=chunks, sections=sections)
        paper.parsed_storage_key = parsed_storage_key
        paper.section_count = len(sections)
        paper.chunk_count = len(chunks)
        paper.parse_error_code = None
        paper.parse_error_message = None
        paper.parsed_at = datetime.now(UTC)
        db.commit()
        db.refresh(paper)
        return paper
    except PaperParseError as error:
        _mark_parse_failed(db=db, paper=paper, code=error.code, message=error.message)
        raise
    except OperationalError:
        db.rollback()
        raise
    except Exception as error:
        _mark_parse_failed(db=db, paper=paper, code="PAPER_PARSE_FAILED", message="PDF 解析失败，请检查文件格式")
        raise PaperParseError("PAPER_PARSE_FAILED", "PDF 解析失败，请检查文件格式") from error


def get_parse_result(db: Session, paper_id: str) -> PaperParseResult:
    paper = get_paper(db=db, paper_id=paper_id)
    if paper.parse_status != PARSE_STATUS_PARSED:
        raise PaperParseError("PAPER_PARSE_RESULT_NOT_FOUND", "资料尚未完成解析")

    sections = list(
        db.scalars(
            select(PaperSection)
            .where(PaperSection.paper_id == paper_id)
            .order_by(PaperSection.section_index.asc())
        )
    )
    chunks = list(
        db.scalars(
            select(PaperChunk)
            .where(PaperChunk.paper_id == paper_id)
            .order_by(PaperChunk.chunk_index.asc())
            .limit(settings.parse_result_preview_limit)
        )
    )
    return PaperParseResult(paper=paper, sections=sections, chunks=chunks)


def _get_pdf_paper(db: Session, paper_id: str) -> Paper:
    try:
        paper = get_paper(db=db, paper_id=paper_id)
    except PaperUploadError as error:
        raise PaperParseError(error.code, error.message) from error

    if paper.file_extension.lower() != "pdf":
        raise PaperParseError("PAPER_PARSE_UNSUPPORTED_TYPE", "当前阶段仅支持 PDF 解析")

    return paper


def _mark_parsing(db: Session, paper: Paper) -> None:
    paper.parse_status = PARSE_STATUS_PARSING
    paper.parse_error_code = None
    paper.parse_error_message = None
    db.commit()
    db.refresh(paper)


def _mark_parse_failed(db: Session, paper: Paper, code: str, message: str) -> None:
    db.rollback()
    paper.parse_status = PARSE_STATUS_FAILED
    paper.parse_error_code = code
    paper.parse_error_message = message
    paper.parsed_at = None
    db.add(paper)
    db.commit()
    db.refresh(paper)


def _resolve_upload_path(storage_key: str) -> Path:
    storage_root = Path(settings.upload_storage_dir).resolve()
    key_path = Path(storage_key)
    parts = key_path.parts[1:] if key_path.parts and key_path.parts[0] == "uploads" else key_path.parts
    target_path = storage_root.joinpath(*parts).resolve()

    if not target_path.is_relative_to(storage_root):
        raise PaperParseError("INVALID_STORAGE_PATH", "资料存储路径无效")
    if not target_path.exists():
        raise PaperParseError("PAPER_FILE_NOT_FOUND", "资料原始文件不存在")

    return target_path


def _extract_pdf_pages(file_path: Path) -> list[ParsedPage]:
    # 按页提取是后续引用追踪的基础，chunk 写入数据库时必须保留页码来源。
    page_chunks = pymupdf4llm.to_markdown(str(file_path), page_chunks=True, write_images=False, ignore_images=True)
    pages: list[ParsedPage] = []
    for index, page in enumerate(page_chunks):
        if not isinstance(page, dict):
            continue

        metadata = page.get("metadata")
        page_number = index + 1
        if isinstance(metadata, dict) and isinstance(metadata.get("page"), int):
            page_number = int(metadata["page"])

        text = str(page.get("text") or "").strip()
        pages.append(ParsedPage(page_number=page_number, text=text))

    return pages


def _extract_sections(pages: list[ParsedPage]) -> list[ParsedSection]:
    sections: list[ParsedSection] = []
    for page in pages:
        for line in page.text.splitlines():
            title = _section_title_from_line(line)
            if title is None:
                continue

            if sections and sections[-1].page_end is None:
                sections[-1] = ParsedSection(
                    title=sections[-1].title,
                    page_start=sections[-1].page_start,
                    page_end=page.page_number,
                )
            sections.append(ParsedSection(title=title, page_start=page.page_number, page_end=None))

    if not sections:
        first_page = pages[0].page_number if pages else None
        last_page = pages[-1].page_number if pages else None
        return [ParsedSection(title="Document", page_start=first_page, page_end=last_page)]

    last_section = sections[-1]
    sections[-1] = ParsedSection(
        title=last_section.title,
        page_start=last_section.page_start,
        page_end=pages[-1].page_number if pages else last_section.page_start,
    )
    return sections


def _section_title_from_line(line: str) -> str | None:
    stripped = line.strip()
    if not stripped:
        return None

    heading_match = re.match(r"^(#{1,3})\s+(.+)$", stripped)
    if heading_match:
        return _clean_title(heading_match.group(2))

    numbered_match = re.match(r"^(\d+(\.\d+)*)\s+([A-Z][\w\s,:-]{3,120})$", stripped)
    if numbered_match:
        return _clean_title(stripped)

    return None


def _clean_title(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()[:300]


def _build_chunks(pages: list[ParsedPage], sections: list[ParsedSection]) -> list[ParsedChunk]:
    chunks: list[ParsedChunk] = []
    current_text = ""
    current_start_page: int | None = None
    current_end_page: int | None = None
    current_section_title: str | None = None

    for page in pages:
        page_text = _normalize_markdown_text(page.text)
        if not page_text:
            continue

        section_title = _section_for_page(sections=sections, page_number=page.page_number)
        paragraphs = [item.strip() for item in re.split(r"\n{2,}", page_text) if item.strip()]
        for paragraph in paragraphs:
            if current_start_page is None:
                current_start_page = page.page_number
                current_section_title = section_title

            if len(current_text) + len(paragraph) + 2 > settings.parse_chunk_max_chars and len(current_text) >= settings.parse_chunk_min_chars:
                chunks.append(
                    ParsedChunk(
                        text=current_text.strip(),
                        section_title=current_section_title,
                        page_start=current_start_page,
                        page_end=current_end_page,
                        quality=_chunk_quality(current_text),
                    )
                )
                current_text = ""
                current_start_page = page.page_number
                current_section_title = section_title

            current_text = f"{current_text}\n\n{paragraph}".strip()
            current_end_page = page.page_number

    if current_text.strip():
        chunks.append(
            ParsedChunk(
                text=current_text.strip(),
                section_title=current_section_title,
                page_start=current_start_page,
                page_end=current_end_page,
                quality=_chunk_quality(current_text),
            )
        )

    return chunks


def _normalize_markdown_text(value: str) -> str:
    lines = [line.rstrip() for line in value.splitlines()]
    return "\n".join(lines).strip()


def _section_for_page(sections: list[ParsedSection], page_number: int) -> str | None:
    for section in sections:
        start = section.page_start or page_number
        end = section.page_end or start
        if start <= page_number <= end:
            return section.title

    return sections[-1].title if sections else None


def _chunk_quality(text: str) -> str:
    compact = re.sub(r"\s+", "", text)
    if len(compact) < settings.parse_chunk_min_chars:
        return "low"

    replacement_ratio = text.count("\ufffd") / max(len(text), 1)
    if replacement_ratio > 0.02:
        return "low"
    if len(compact) < settings.parse_chunk_max_chars * 0.4:
        return "medium"

    return "high"


def _overall_quality(chunks: list[ParsedChunk], sections: list[ParsedSection]) -> str:
    if not chunks:
        return "low"

    low_count = sum(1 for chunk in chunks if chunk.quality == "low")
    high_count = sum(1 for chunk in chunks if chunk.quality == "high")
    if low_count / len(chunks) > 0.4:
        return "low"
    if high_count / len(chunks) > 0.5 and len(sections) > 1:
        return "high"

    return "medium"


def _write_parsed_markdown(paper_id: str, markdown: str) -> str:
    storage_root = Path(settings.extracted_storage_dir).resolve()
    paper_dir = (storage_root / paper_id).resolve()
    target_path = (paper_dir / "parsed.md").resolve()

    if not target_path.is_relative_to(storage_root):
        raise PaperParseError("INVALID_STORAGE_PATH", "解析结果存储路径无效")

    paper_dir.mkdir(parents=True, exist_ok=True)
    target_path.write_text(markdown, encoding="utf-8")
    return f"extracted/{paper_id}/parsed.md"


def _replace_parse_rows(
    db: Session,
    paper: Paper,
    sections: list[ParsedSection],
    chunks: list[ParsedChunk],
) -> None:
    db.execute(delete(PaperChunk).where(PaperChunk.paper_id == paper.id))
    db.execute(delete(PaperSection).where(PaperSection.paper_id == paper.id))

    section_rows: list[PaperSection] = []
    section_id_by_title: dict[str, str] = {}
    for index, section in enumerate(sections):
        section_row = PaperSection(
            id=str(uuid4()),
            paper_id=paper.id,
            section_index=index,
            title=section.title,
            source_page_start=section.page_start,
            source_page_end=section.page_end,
        )
        section_rows.append(section_row)
        section_id_by_title.setdefault(section.title, section_row.id)

    db.add_all(section_rows)
    # 先写入章节行，再写入引用章节 id 的 chunk，避免 ORM 无 relationship 时批量插入顺序触发外键错误。
    db.flush()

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
