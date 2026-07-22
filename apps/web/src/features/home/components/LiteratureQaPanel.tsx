"use client";

import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Edit3,
  FileText,
  Globe2,
  Loader2,
  MessageSquareText,
  MoreVertical,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import {
  createQaConversation,
  createQaConversationMessage,
  deleteQaConversation,
  getQaConversation,
  listQaConversations,
  updateQaConversation,
} from "../services/qaService";
import type { AnswerSource, QaConversationDetail, QaConversationSummary, QaMessage } from "../types/qa";

type QuestionAnchor = {
  id: string;
  label: string;
  createdAt: string;
};

/**
 * 首页问答工作区：负责会话列表、当前会话详情、提问提交和来源展示的前端状态编排。
 * 真正的 RAG 检索、联网搜索和回答生成都在后端完成，前端只发送问题和配置选项。
 */
export function LiteratureQaPanel() {
  // 会话状态分成“列表”和“详情”两层，避免每次切换会话都重新加载全部消息内容。
  const [conversations, setConversations] = useState<QaConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [conversationDetail, setConversationDetail] = useState<QaConversationDetail | null>(null);
  const [question, setQuestion] = useState("");
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [openMenuConversationId, setOpenMenuConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeConversationId) ?? null,
    [activeConversationId, conversations],
  );

  const questionAnchors = useMemo<QuestionAnchor[]>(
    () =>
      (conversationDetail?.messages ?? [])
        .filter((message) => message.role === "user")
        .map((message) => ({
          id: message.id,
          label: message.content,
          createdAt: message.createdAt,
        })),
    [conversationDetail?.messages],
  );

  useEffect(() => {
    let isMounted = true;

    // 首次进入页面时只自动打开最近一条会话；没有会话时保持空状态，等用户第一次提问再创建。
    async function loadInitialConversations() {
      setIsLoading(true);
      setError(null);
      try {
        const nextConversations = await listQaConversations();
        if (!isMounted) {
          return;
        }
        setConversations(nextConversations);
        const firstConversation = nextConversations[0] ?? null;
        setActiveConversationId(firstConversation?.id ?? null);
        if (firstConversation) {
          const detail = await getQaConversation(firstConversation.id);
          if (isMounted) {
            setConversationDetail(detail);
          }
        } else {
          setConversationDetail(null);
        }
      } catch (loadError) {
        if (isMounted) {
          setError(loadError instanceof Error ? loadError.message : "会话加载失败");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadInitialConversations();

    return () => {
      isMounted = false;
    };
  }, []);

  // 列表刷新后显式指定要激活的会话，保证新建、删除、提交问题后的侧栏与主面板同步。
  async function refreshConversations(nextActiveId: string | null) {
    const nextConversations = await listQaConversations();
    setConversations(nextConversations);
    setActiveConversationId(nextActiveId);
  }

  // 切换会话时禁止在回答生成中切换，避免旧请求返回后覆盖当前会话内容。
  async function handleSelectConversation(conversationId: string) {
    if (conversationId === activeConversationId || isSending) {
      return;
    }
    setError(null);
    setActiveConversationId(conversationId);
    setOpenMenuConversationId(null);
    setEditingConversationId(null);
    try {
      const detail = await getQaConversation(conversationId);
      setConversationDetail(detail);
    } catch (selectError) {
      setError(selectError instanceof Error ? selectError.message : "会话详情加载失败");
    }
  }

  // 用户可以手动新建空会话；如果直接提问，ensureActiveConversation 会自动补建。
  async function handleCreateConversation() {
    if (isCreating || isSending) {
      return;
    }
    setIsCreating(true);
    setError(null);
    try {
      const conversation = await createQaConversation();
      await refreshConversations(conversation.id);
      setConversationDetail({ conversation, messages: [] });
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "新建会话失败");
    } finally {
      setIsCreating(false);
    }
  }

  function handleStartRename(conversation: QaConversationSummary) {
    setEditingConversationId(conversation.id);
    setEditingTitle(conversation.title);
    setOpenMenuConversationId(null);
  }

  async function handleSaveRename(conversationId: string) {
    const normalizedTitle = editingTitle.trim();
    if (normalizedTitle.length < 1) {
      setError("会话标题不能为空");
      return;
    }

    try {
      const updatedConversation = await updateQaConversation(conversationId, normalizedTitle);
      setConversations((current) =>
        current.map((conversation) => (conversation.id === conversationId ? updatedConversation : conversation)),
      );
      if (conversationDetail?.conversation.id === conversationId) {
        setConversationDetail({
          ...conversationDetail,
          conversation: updatedConversation,
        });
      }
      setEditingConversationId(null);
      setEditingTitle("");
    } catch (renameError) {
      setError(renameError instanceof Error ? renameError.message : "重命名会话失败");
    }
  }

  // 删除会话后回到最新一条可用会话；如果已无会话，主面板回到空状态。
  async function handleDeleteConversation(conversationId: string) {
    const confirmed = window.confirm("删除后会清除该会话下的所有问答记录，确定删除吗？");
    if (!confirmed) {
      return;
    }

    try {
      await deleteQaConversation(conversationId);
      const nextConversations = await listQaConversations();
      const nextActiveConversation = nextConversations[0] ?? null;
      setConversations(nextConversations);
      setActiveConversationId(nextActiveConversation?.id ?? null);
      setOpenMenuConversationId(null);
      setEditingConversationId(null);
      if (nextActiveConversation) {
        setConversationDetail(await getQaConversation(nextActiveConversation.id));
      } else {
        setConversationDetail(null);
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除会话失败");
    }
  }

  // 首次提问时懒创建会话，避免用户只是打开首页时产生空的历史记录。
  async function ensureActiveConversation(): Promise<string> {
    if (activeConversationId) {
      return activeConversationId;
    }
    const conversation = await createQaConversation();
    setConversationDetail({ conversation, messages: [] });
    await refreshConversations(conversation.id);
    return conversation.id;
  }

  // 提交问题只携带必要参数：问题、topK 和联网搜索开关；检索上下文、来源绑定和模型调用都由后端处理。
  async function submitQuestion() {
    const normalizedQuestion = question.trim();
    if (normalizedQuestion.length < 2) {
      setError("请输入至少 2 个字符的问题");
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      const conversationId = await ensureActiveConversation();
      const nextDetail = await createQaConversationMessage(conversationId, {
        question: normalizedQuestion,
        topK: 8,
        webSearchEnabled,
      });
      setConversationDetail(nextDetail);
      await refreshConversations(nextDetail.conversation.id);
      setQuestion("");
      // 后端返回完整会话后再滚动到最新问题，方便用户快速定位本轮问答。
      window.setTimeout(() => {
        const latestUserMessage = [...nextDetail.messages].reverse().find((message) => message.role === "user");
        document.getElementById(messageAnchorId(latestUserMessage?.id ?? ""))?.scrollIntoView({ behavior: "smooth" });
      }, 0);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "提交问题失败");
    } finally {
      setIsSending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitQuestion();
  }

  function handleJumpToQuestion(messageId: string) {
    document.getElementById(messageAnchorId(messageId))?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  return (
    <div className="grid h-[calc(100vh-128px)] min-h-[620px] gap-4 lg:grid-cols-[280px_minmax(0,1fr)_220px]">
      <ConversationSidebar
        activeConversationId={activeConversationId}
        conversations={conversations}
        editingConversationId={editingConversationId}
        editingTitle={editingTitle}
        isCreating={isCreating}
        isLoading={isLoading}
        onCreateConversation={handleCreateConversation}
        onDeleteConversation={handleDeleteConversation}
        onSaveRename={handleSaveRename}
        onSelectConversation={handleSelectConversation}
        onStartRename={handleStartRename}
        openMenuConversationId={openMenuConversationId}
        setEditingConversationId={setEditingConversationId}
        setEditingTitle={setEditingTitle}
        setOpenMenuConversationId={setOpenMenuConversationId}
      />

      <section className="flex min-h-0 flex-col rounded-lg border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-xl font-semibold text-foreground">{activeConversation?.title ?? "新会话"}</h2>
        </div>

        <MessageList isLoading={isLoading} isSending={isSending} messages={conversationDetail?.messages ?? []} />

        {error ? (
          <div className="mx-5 mb-4 flex items-center gap-3 rounded-md border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
            <AlertCircle aria-hidden="true" className="h-4 w-4 text-primary" />
            {error}
          </div>
        ) : null}

        <Composer
          isSending={isSending}
          onSubmit={handleSubmit}
          onSubmitByShortcut={submitQuestion}
          question={question}
          setQuestion={setQuestion}
          setWebSearchEnabled={setWebSearchEnabled}
          webSearchEnabled={webSearchEnabled}
        />
      </section>

      <QuestionOutline
        isLoading={isLoading}
        onJumpToQuestion={handleJumpToQuestion}
        questions={questionAnchors}
      />
    </div>
  );
}

type ConversationSidebarProps = {
  activeConversationId: string | null;
  conversations: QaConversationSummary[];
  editingConversationId: string | null;
  editingTitle: string;
  isCreating: boolean;
  isLoading: boolean;
  onCreateConversation: () => void;
  onDeleteConversation: (conversationId: string) => void;
  onSaveRename: (conversationId: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onStartRename: (conversation: QaConversationSummary) => void;
  openMenuConversationId: string | null;
  setEditingConversationId: (conversationId: string | null) => void;
  setEditingTitle: (title: string) => void;
  setOpenMenuConversationId: (conversationId: string | null) => void;
};

// 左侧会话栏只负责会话选择、重命名和删除入口；消息内容不在这里渲染，避免侧栏过重。
function ConversationSidebar({
  activeConversationId,
  conversations,
  editingConversationId,
  editingTitle,
  isCreating,
  isLoading,
  onCreateConversation,
  onDeleteConversation,
  onSaveRename,
  onSelectConversation,
  onStartRename,
  openMenuConversationId,
  setEditingConversationId,
  setEditingTitle,
  setOpenMenuConversationId,
}: ConversationSidebarProps) {
  return (
    <aside className="flex min-h-0 flex-col rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">会话</h2>
          <p className="text-xs text-muted-foreground">{conversations.length} 个记录</p>
        </div>
        <Button
          aria-label="新建会话"
          disabled={isCreating}
          onClick={onCreateConversation}
          size="icon"
          type="button"
          variant="outline"
        >
          {isCreating ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Plus aria-hidden="true" className="h-4 w-4" />
          )}
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="flex items-center gap-2 px-3 py-4 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            加载会话中
          </div>
        ) : null}

        {!isLoading && conversations.length === 0 ? (
          <div className="px-3 py-6 text-sm leading-6 text-muted-foreground">
            暂无会话。你可以直接提问，系统会自动创建第一轮会话。
          </div>
        ) : null}

        <div className="grid gap-1">
          {conversations.map((conversation) => (
            <div
              className={cn(
                "group relative rounded-md transition-colors hover:bg-muted",
                conversation.id === activeConversationId && "bg-muted text-foreground",
              )}
              key={conversation.id}
            >
              {editingConversationId === conversation.id ? (
                <form
                  className="grid gap-2 p-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    onSaveRename(conversation.id);
                  }}
                >
                  <input
                    autoFocus
                    className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
                    maxLength={200}
                    onChange={(event) => setEditingTitle(event.target.value)}
                    value={editingTitle}
                  />
                  <div className="flex gap-2">
                    <Button size="sm" type="submit">
                      保存
                    </Button>
                    <Button
                      onClick={() => setEditingConversationId(null)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      取消
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <button
                    className="w-full px-3 py-3 pr-10 text-left"
                    onClick={() => onSelectConversation(conversation.id)}
                    type="button"
                  >
                    <p className="line-clamp-2 text-sm font-medium leading-5 text-foreground">{conversation.title}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>{conversation.messageCount} 条消息</span>
                      <span>{formatDate(conversation.lastMessageAt ?? conversation.updatedAt)}</span>
                    </div>
                  </button>
                  <button
                    aria-label="会话操作"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground opacity-0 transition hover:bg-background hover:text-foreground group-hover:opacity-100"
                    onClick={() =>
                      setOpenMenuConversationId(openMenuConversationId === conversation.id ? null : conversation.id)
                    }
                    type="button"
                  >
                    <MoreVertical aria-hidden="true" className="h-4 w-4" />
                  </button>
                  {openMenuConversationId === conversation.id ? (
                    <div className="absolute right-2 top-10 z-10 w-28 rounded-md border border-border bg-card p-1 shadow-soft">
                      <button
                        className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs text-foreground hover:bg-muted"
                        onClick={() => onStartRename(conversation)}
                        type="button"
                      >
                        <Edit3 aria-hidden="true" className="h-3.5 w-3.5" />
                        重命名
                      </button>
                      <button
                        className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs text-foreground hover:bg-muted"
                        onClick={() => onDeleteConversation(conversation.id)}
                        type="button"
                      >
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        删除
                      </button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

type MessageListProps = {
  isLoading: boolean;
  isSending: boolean;
  messages: QaMessage[];
};

// 中间消息区根据加载、空会话和已有消息三种状态切换，来源与 evidence map 放在回答气泡下方。
function MessageList({ isLoading, isSending, messages }: MessageListProps) {
  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />
        正在加载会话
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-5">
        <div className="max-w-xl text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-muted text-primary">
            <Search aria-hidden="true" className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-lg font-semibold text-foreground">向资料库提问</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            系统会从已解析并写入向量库的 PDF 中检索证据，开启联网搜索时会把同一个问题发送给搜索服务补充来源。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
      {isSending ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          AI 正在检索资料库并生成回答
        </div>
      ) : null}
    </div>
  );
}

// 单条消息负责区分用户提问和 AI 回答；回答完成后才展示来源，失败消息只展示后端返回的友好错误。
function MessageBubble({ message }: { message: QaMessage }) {
  const isUser = message.role === "user";

  return (
    <article className={cn("scroll-mt-4 flex", isUser ? "justify-end" : "justify-start")} id={messageAnchorId(message.id)}>
      <div className={cn("max-w-[900px] space-y-3", isUser ? "w-fit" : "w-full")}>
        <div
          className={cn(
            "rounded-lg px-4 py-3 text-sm leading-7",
            isUser ? "bg-primary text-primary-foreground" : "border border-border bg-background text-foreground",
          )}
        >
          {message.status === "failed" ? (
            <div className="flex items-start gap-3">
              <AlertCircle aria-hidden="true" className="mt-1 h-4 w-4 flex-none text-primary" />
              <div>
                <p className="font-medium">回答生成失败</p>
                <p className="mt-1 text-muted-foreground">{message.errorMessage ?? "请稍后重试"}</p>
              </div>
            </div>
          ) : (
            <div className="whitespace-pre-wrap">{message.content || "生成中..."}</div>
          )}
        </div>

        {!isUser && message.status === "completed" ? <AnswerEvidence message={message} /> : null}
      </div>
    </article>
  );
}

// 回答证据区展示后端返回的来源、evidence map 和限制说明，是用户复核回答依据的主要入口。
function AnswerEvidence({ message }: { message: QaMessage }) {
  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {message.retrieval ? (
            <>
              <Badge variant="muted">{message.retrieval.modelProvider}</Badge>
              <Badge variant="outline">{message.retrieval.embeddingModel}</Badge>
              <span>{message.retrieval.resultCount} 个来源</span>
              {message.retrieval.webSearchEnabled ? (
                <Badge variant="outline">{message.retrieval.webSearchResultCount} 个联网来源</Badge>
              ) : null}
            </>
          ) : null}
        </div>

        {message.evidenceMap.length > 0 ? (
          <div className="space-y-2">
            {message.evidenceMap.map((item) => (
              <Card className="p-3 shadow-none" key={`${message.id}-${item.claim}-${item.sourceIds.join("-")}`}>
                <p className="text-sm leading-6 text-foreground">{item.claim}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">{item.confidence}</Badge>
                  <span>{item.sourceIds.join(", ")}</span>
                  {item.note ? <span>{item.note}</span> : null}
                </div>
              </Card>
            ))}
          </div>
        ) : null}

        {message.limitations.length > 0 ? (
          <div className="flex items-start gap-3 rounded-md border border-border bg-muted/40 px-4 py-3 text-xs leading-5 text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none text-primary" />
            <div className="space-y-1">
              {message.limitations.map((limitation) => (
                <p key={limitation}>{limitation}</p>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <aside className="space-y-2">
        <h3 className="text-xs font-semibold uppercase text-muted-foreground">来源</h3>
        {message.sources.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-muted/35 p-3 text-xs text-muted-foreground">
            没有可展示来源。
          </div>
        ) : null}
        {message.sources.map((source) => (
          <SourceCard key={`${message.id}-${source.sourceId}`} source={source} />
        ))}
      </aside>
    </div>
  );
}

// 来源卡片区分联网搜索和上传文献：联网来源展示 URL，上传文献来源展示页码和章节信息。
function SourceCard({ source }: { source: AnswerSource }) {
  if (source.sourceType === "web_search") {
    return (
      <article className="rounded-md border border-border bg-background p-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline">{source.sourceId}</Badge>
          <Globe2 aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
          {source.rank ? <span>Rank {source.rank}</span> : null}
        </div>
        {source.title ? <p className="mt-2 text-sm font-medium leading-5 text-foreground">{source.title}</p> : null}
        {source.url ? (
          <a
            className="mt-2 block truncate text-xs text-primary hover:underline"
            href={source.url}
            rel="noreferrer"
            target="_blank"
          >
            {source.url}
          </a>
        ) : null}
        <p className="mt-2 line-clamp-4 text-xs leading-5 text-muted-foreground">{source.snippet}</p>
      </article>
    );
  }

  return (
    <article className="rounded-md border border-border bg-background p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="outline">{source.sourceId}</Badge>
        <FileText aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
        <span>页码 {formatPageRange(source.sourcePageStart, source.sourcePageEnd)}</span>
      </div>
      {source.sectionTitle ? <p className="mt-2 truncate text-sm font-medium text-foreground">{source.sectionTitle}</p> : null}
      <p className="mt-2 line-clamp-4 text-xs leading-5 text-muted-foreground">{source.snippet}</p>
    </article>
  );
}

type QuestionOutlineProps = {
  isLoading: boolean;
  onJumpToQuestion: (messageId: string) => void;
  questions: QuestionAnchor[];
};

// 右侧问题定位只索引用户提问，便于长会话中快速跳回某一轮问题。
function QuestionOutline({ isLoading, onJumpToQuestion, questions }: QuestionOutlineProps) {
  return (
    <aside className="hidden min-h-0 flex-col rounded-lg border border-border bg-card lg:flex">
      <div className="border-b border-border px-4 py-4">
        <h2 className="text-sm font-semibold text-foreground">问题定位</h2>
        <p className="text-xs text-muted-foreground">{questions.length} 个问题</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="px-3 py-4 text-sm text-muted-foreground">加载中</div>
        ) : null}
        {!isLoading && questions.length === 0 ? (
          <div className="px-3 py-6 text-sm leading-6 text-muted-foreground">当前会话还没有问题。</div>
        ) : null}
        <div className="grid gap-1">
          {questions.map((question, index) => (
            <button
              className="rounded-md px-3 py-2 text-left transition hover:bg-muted"
              key={question.id}
              onClick={() => onJumpToQuestion(question.id)}
              title={question.label}
              type="button"
            >
              <p className="text-xs font-medium text-muted-foreground">问题 {index + 1}</p>
              <p className="mt-1 line-clamp-3 text-sm leading-5 text-foreground">{question.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{formatDate(question.createdAt)}</p>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}

type ComposerProps = {
  isSending: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onSubmitByShortcut: () => void;
  question: string;
  setQuestion: (value: string) => void;
  setWebSearchEnabled: (value: boolean) => void;
  webSearchEnabled: boolean;
};

function Composer({
  isSending,
  onSubmit,
  onSubmitByShortcut,
  question,
  setQuestion,
  setWebSearchEnabled,
  webSearchEnabled,
}: ComposerProps) {
  const canSubmit = question.trim().length >= 2 && !isSending;

  // Enter 默认发送，Shift + Enter 保留给多行问题，和常见对话工具保持一致。
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }
    event.preventDefault();
    if (canSubmit) {
      void onSubmitByShortcut();
    }
  }

  return (
    <form className="border-t border-border p-4" onSubmit={onSubmit}>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <label className="flex items-center gap-2 text-sm font-medium text-foreground">
          <input
            checked={webSearchEnabled}
            className="h-4 w-4 accent-primary"
            onChange={(event) => setWebSearchEnabled(event.target.checked)}
            type="checkbox"
          />
          <Globe2 aria-hidden="true" className="h-4 w-4 text-primary" />
          启用联网搜索
        </label>
        <p className="text-xs text-muted-foreground">Enter 发送，Shift + Enter 换行</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
        <textarea
          className="min-h-[96px] resize-none rounded-md border border-border bg-background px-3 py-3 text-sm leading-6 text-foreground outline-none transition placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          disabled={isSending}
          maxLength={1000}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="例如：这些文献如何解释土地流转对农户收入的影响机制？"
          value={question}
        />
        <Button className="h-full min-h-11 lg:w-36" disabled={!canSubmit} type="submit">
          {isSending ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <MessageSquareText aria-hidden="true" className="h-4 w-4" />
          )}
          {isSending ? "回答中" : "提问"}
        </Button>
      </div>
    </form>
  );
}

function messageAnchorId(messageId: string): string {
  return `qa-message-${messageId}`;
}

function formatDate(value: string | null): string {
  if (!value) {
    return "暂无";
  }
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatPageRange(start: number | null, end: number | null): string {
  if (start === null && end === null) {
    return "未知";
  }

  if (start === end || end === null) {
    return String(start);
  }

  return `${start}-${end}`;
}
