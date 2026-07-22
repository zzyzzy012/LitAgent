from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from pgvector.sqlalchemy import Vector


class Base(DeclarativeBase):
    pass


class Paper(Base):
    """上传资料主表，保存文件元信息、解析状态和文献基础元数据。"""

    __tablename__ = "papers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    # 服务端规范化后的文件名和相对 storage key；API 不返回本地绝对路径。
    stored_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(Text, nullable=False)
    # 上传校验和后续处理分支依赖 MIME 与扩展名，当前只有 PDF 会进入自动 ingest。
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_extension: Mapped[str] = mapped_column(String(20), nullable=False)
    # 文件大小和 sha256 用于展示、审计以及后续去重扩展。
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    upload_status: Mapped[str] = mapped_column(String(32), nullable=False, default="uploaded")
    # parse_status/quality 驱动资料库页面状态，也会影响问答时是否提示人工复核。
    parse_status: Mapped[str] = mapped_column(String(32), nullable=False, default="not_parsed")
    parse_quality: Mapped[str | None] = mapped_column(String(32), nullable=True)
    # 解析后的 Markdown 相对路径，以及本次解析产生的章节和 chunk 数量。
    parsed_storage_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    section_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    chunk_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 解析失败信息保存在资料行上，方便前端列表不额外查 job 也能展示错误。
    parse_error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    parse_error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    parsed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    title: Mapped[str | None] = mapped_column(String(500), nullable=True)
    authors: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    published_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


class PaperSection(Base):
    """PDF 解析出的章节边界，用于给 chunk 和引用来源提供章节上下文。"""

    __tablename__ = "paper_sections"
    __table_args__ = (
        UniqueConstraint("paper_id", "section_index", name="uq_paper_sections_paper_index"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    paper_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("papers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # section_index 保留原文顺序；页码范围用于后续人工回到 PDF 复核。
    section_index: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    source_page_start: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_page_end: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


class PaperChunk(Base):
    """RAG 检索的最小文本单元，必须保留来源页码和解析质量。"""

    __tablename__ = "paper_chunks"
    __table_args__ = (
        UniqueConstraint("paper_id", "chunk_index", name="uq_paper_chunks_paper_index"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    paper_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("papers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # section_id 可为空，保留 section_title 是为了章节删除或识别失败时仍能展示上下文。
    section_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("paper_sections.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    # chunk_index 是整篇资料内的稳定顺序，answer source 和前端预览都会使用。
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    section_title: Mapped[str | None] = mapped_column(Text, nullable=True)
    # chunk_text 是会进入 embedding 和 prompt 的文本，必须和页码来源一起保存。
    chunk_text: Mapped[str] = mapped_column(Text, nullable=False)
    source_page_start: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_page_end: Mapped[int | None] = mapped_column(Integer, nullable=True)
    parse_quality: Mapped[str] = mapped_column(String(32), nullable=False, default="medium")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


class PaperEmbedding(Base):
    """文献 chunk 的向量表，按模型和 provider 记录向量空间。"""

    __tablename__ = "paper_embeddings"
    __table_args__ = (
        UniqueConstraint("chunk_id", "embedding_model", "model_provider", name="uq_paper_embeddings_chunk_model"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    paper_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("papers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    chunk_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("paper_chunks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # 当前数据库固定 VECTOR(768)，embedding_dimension 仍显式保存，避免未来多维度配置混用。
    embedding: Mapped[list[float]] = mapped_column(Vector(768), nullable=False)
    embedding_model: Mapped[str] = mapped_column(String(120), nullable=False)
    embedding_dimension: Mapped[int] = mapped_column(Integer, nullable=False)
    model_provider: Mapped[str] = mapped_column(String(80), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


class PaperIngestJob(Base):
    """PDF 自动处理任务，串联解析、切分和向量入库阶段。"""

    __tablename__ = "paper_ingest_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    paper_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("papers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # status 表示队列整体状态，stage 表示当前处理阶段，前端进度提示依赖这两个字段。
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="queued", index=True)
    stage: Mapped[str] = mapped_column(String(32), nullable=False, default="queued")
    # attempt_count/max_attempts 用于 worker 重试与超时任务恢复。
    attempt_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 指定本任务使用的 embedding 配置；为空时运行时解析默认配置。
    embedding_config_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    locked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


class ModelConfig(Base):
    """模型与搜索供应商配置表，保存用途、模型名、默认状态和加密后的 API Key。"""

    __tablename__ = "model_configs"
    __table_args__ = (
        UniqueConstraint("usage_type", "provider", "model_name", name="uq_model_configs_usage_provider_model"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    # usage_type 区分 chat、embedding、search 三条业务链路。
    usage_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(80), nullable=False)
    display_name: Mapped[str] = mapped_column(String(160), nullable=False)
    model_name: Mapped[str] = mapped_column(String(160), nullable=False)
    # base_url 用于 Ollama 或 OpenAI-compatible 服务，官方云服务通常为空。
    base_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    api_key_env_name: Mapped[str] = mapped_column(String(120), nullable=False)
    # API Key 只保存密文，响应模型只返回 has_api_key。
    api_key_ciphertext: Mapped[str | None] = mapped_column(Text, nullable=True)
    # embedding 配置必须和 pgvector 维度一致，当前固定为 768。
    embedding_dimension: Mapped[int | None] = mapped_column(Integer, nullable=True)
    timeout_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


class QaConversation(Base):
    """首页资料库问答会话主表。"""

    __tablename__ = "qa_conversations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="active")
    # last_message_at 用于会话列表排序，不必扫描所有消息。
    last_message_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


class QaMessage(Base):
    """会话中的用户消息或助手回答，助手消息保存检索配置和生成状态。"""

    __tablename__ = "qa_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    conversation_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("qa_conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # generating 是先落库再调用模型的占位状态，失败或超时会被收口成 failed。
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="completed")
    # 联网搜索 query 固定为用户问题，避免发送完整草稿或额外上下文给搜索服务。
    web_search_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    web_search_query: Mapped[str | None] = mapped_column(Text, nullable=True)
    top_k: Mapped[int | None] = mapped_column(Integer, nullable=True)
    embedding_config_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    chat_config_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    # retrieval_metadata、limitations 是回答时的快照，历史会话无需重新检索即可展示。
    retrieval_metadata: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    limitations: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )


class QaMessageSource(Base):
    """助手回答使用的来源快照，保存上传文献 chunk 或联网搜索结果。"""

    __tablename__ = "qa_message_sources"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    message_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("qa_messages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    source_id: Mapped[str] = mapped_column(String(32), nullable=False)
    # source_type 决定来源定位字段：uploaded_paper 使用 paper/chunk/page，web_search 使用 URL。
    source_type: Mapped[str] = mapped_column(String(32), nullable=False)
    paper_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    chunk_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    chunk_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    section_title: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_page_start: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_page_end: Mapped[int | None] = mapped_column(Integer, nullable=True)
    parse_quality: Mapped[str | None] = mapped_column(String(32), nullable=True)
    score: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    snippet: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str | None] = mapped_column(Text, nullable=True)
    url: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    accessed_at: Mapped[str | None] = mapped_column(Text, nullable=True)
    rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )


class QaMessageEvidenceItem(Base):
    """回答中关键观点与来源 ID 的绑定关系，用于人工复核和防止虚构引用。"""

    __tablename__ = "qa_message_evidence_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    message_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("qa_messages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    claim: Mapped[str] = mapped_column(Text, nullable=False)
    # model_summary 只能表示模型归纳，不应作为外部事实来源。
    source_type: Mapped[str] = mapped_column(String(32), nullable=False)
    source_ids: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    confidence: Mapped[str] = mapped_column(String(20), nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
