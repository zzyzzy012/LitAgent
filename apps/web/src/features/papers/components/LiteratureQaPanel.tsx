"use client";

import { FormEvent, useState } from "react";
import { AlertCircle, Bot, FileText, Globe2, MessageSquareText, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { answerLiteratureQuestion } from "../services/qaService";
import type { LiteratureAnswerResponse } from "../types/qa";
import type { EmbeddingProviderConfig } from "../types/retrieval";
import type { WebSearchConfig } from "../types/search";

type ChatProviderConfig = {
  provider: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  timeoutSeconds: number;
};

export function LiteratureQaPanel() {
  const [question, setQuestion] = useState("");
  const [answerResult, setAnswerResult] = useState<LiteratureAnswerResponse | null>(null);
  const [isAnswering, setIsAnswering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [embeddingProviderConfig, setEmbeddingProviderConfig] = useState<EmbeddingProviderConfig>({
    provider: "gemini",
    model: "gemini/gemini-embedding-001",
    apiKey: "",
    baseUrl: "",
    dimension: 768,
    timeoutSeconds: 30,
  });
  const [chatProviderConfig, setChatProviderConfig] = useState<ChatProviderConfig>({
    provider: "deepseek",
    model: "deepseek/deepseek-chat",
    apiKey: "",
    baseUrl: "",
    timeoutSeconds: 60,
  });
  const [webSearchConfig, setWebSearchConfig] = useState<WebSearchConfig>({
    enabled: false,
    provider: "brave",
    apiKey: "",
    query: "",
    count: 5,
    timeoutSeconds: 20,
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedQuestion = question.trim();
    if (normalizedQuestion.length < 2) {
      setError("请输入至少 2 个字符的问题");
      return;
    }

    setIsAnswering(true);
    setError(null);

    try {
      const nextAnswer = await answerLiteratureQuestion({
        question: normalizedQuestion,
        topK: 8,
        embeddingProviderConfig,
        chatProviderConfig,
        webSearchConfig,
      });
      setAnswerResult(nextAnswer);
    } catch (answerError) {
      setError(answerError instanceof Error ? answerError.message : "文献问答失败");
    } finally {
      setIsAnswering(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="muted">Literature QA</Badge>
            <Badge variant="outline">RAG</Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold text-foreground">向资料库提问</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            AI 会先检索已向量化的文献片段，再基于来源编号生成答案。云端模型只接收问题和命中的片段，不接收整篇 PDF。
          </p>
        </div>
        <div className="hidden h-11 w-11 flex-none items-center justify-center rounded-xl bg-primary text-primary-foreground sm:flex">
          <Bot aria-hidden="true" className="h-5 w-5" />
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <ProviderInput
            label="Embedding Provider"
            onChange={(value) => setEmbeddingProviderConfig({ ...embeddingProviderConfig, provider: value })}
            placeholder="gemini / openai / jina"
            value={embeddingProviderConfig.provider}
          />
          <ProviderInput
            label="Embedding Model"
            onChange={(value) => setEmbeddingProviderConfig({ ...embeddingProviderConfig, model: value })}
            placeholder="gemini/gemini-embedding-001"
            value={embeddingProviderConfig.model}
          />
          <ProviderInput
            label="Chat Provider"
            onChange={(value) => setChatProviderConfig({ ...chatProviderConfig, provider: value })}
            placeholder="deepseek / openai"
            value={chatProviderConfig.provider}
          />
          <ProviderInput
            label="Chat Model"
            onChange={(value) => setChatProviderConfig({ ...chatProviderConfig, model: value })}
            placeholder="deepseek/deepseek-chat"
            value={chatProviderConfig.model}
          />
          <ProviderInput
            isSecret
            label="Embedding API Key"
            onChange={(value) => setEmbeddingProviderConfig({ ...embeddingProviderConfig, apiKey: value })}
            placeholder="留空则使用后端 .env"
            value={embeddingProviderConfig.apiKey ?? ""}
          />
          <ProviderInput
            isSecret
            label="Chat API Key"
            onChange={(value) => setChatProviderConfig({ ...chatProviderConfig, apiKey: value })}
            placeholder="留空则使用后端 .env"
            value={chatProviderConfig.apiKey ?? ""}
          />
          <ProviderInput
            label="Embedding Base URL"
            onChange={(value) => setEmbeddingProviderConfig({ ...embeddingProviderConfig, baseUrl: value })}
            placeholder="可留空"
            value={embeddingProviderConfig.baseUrl ?? ""}
          />
          <ProviderInput
            label="Chat Base URL"
            onChange={(value) => setChatProviderConfig({ ...chatProviderConfig, baseUrl: value })}
            placeholder="可留空"
            value={chatProviderConfig.baseUrl}
          />
          <NumberInput
            label="Dimension"
            max={4096}
            min={1}
            onChange={(value) => setEmbeddingProviderConfig({ ...embeddingProviderConfig, dimension: value })}
            value={embeddingProviderConfig.dimension}
          />
          <NumberInput
            label="Chat Timeout"
            max={180}
            min={5}
            onChange={(value) => setChatProviderConfig({ ...chatProviderConfig, timeoutSeconds: value })}
            value={chatProviderConfig.timeoutSeconds}
          />
        </div>

        <section className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
          <label className="flex items-center justify-between gap-4 text-sm font-medium text-foreground">
            <span className="flex items-center gap-2">
              <Globe2 aria-hidden="true" className="h-4 w-4 text-primary" />
              启用联网搜索
            </span>
            <input
              checked={webSearchConfig.enabled}
              className="h-4 w-4 accent-primary"
              onChange={(event) => setWebSearchConfig({ ...webSearchConfig, enabled: event.target.checked })}
              type="checkbox"
            />
          </label>
          {webSearchConfig.enabled ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <ProviderInput
                label="Search Provider"
                onChange={(value) => setWebSearchConfig({ ...webSearchConfig, provider: value })}
                placeholder="brave"
                value={webSearchConfig.provider}
              />
              <ProviderInput
                isSecret
                label="Brave API Key"
                onChange={(value) => setWebSearchConfig({ ...webSearchConfig, apiKey: value })}
                placeholder="留空则使用后端 .env"
                value={webSearchConfig.apiKey ?? ""}
              />
              <NumberInput
                label="Search Count"
                max={10}
                min={1}
                onChange={(value) => setWebSearchConfig({ ...webSearchConfig, count: value })}
                value={webSearchConfig.count}
              />
              <NumberInput
                label="Search Timeout"
                max={60}
                min={5}
                onChange={(value) => setWebSearchConfig({ ...webSearchConfig, timeoutSeconds: value })}
                value={webSearchConfig.timeoutSeconds}
              />
              <label className="grid gap-1 text-xs font-medium text-muted-foreground md:col-span-2 xl:col-span-4">
                Search Query
                <input
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
                  maxLength={400}
                  onChange={(event) => setWebSearchConfig({ ...webSearchConfig, query: event.target.value })}
                  placeholder="留空则使用用户问题；可输入 site:gov.cn filetype:pdf 等检索语法"
                  value={webSearchConfig.query ?? ""}
                />
              </label>
            </div>
          ) : null}
        </section>

        <form className="grid gap-3 lg:grid-cols-[1fr_auto]" onSubmit={handleSubmit}>
          <textarea
            className="min-h-[96px] rounded-md border border-border bg-background px-3 py-3 text-sm leading-6 text-foreground outline-none transition placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            maxLength={1000}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="例如：这些文献如何解释土地流转对农户收入的影响机制？"
            value={question}
          />
          <Button className="h-full min-h-11 lg:w-36" disabled={isAnswering} type="submit">
            <MessageSquareText aria-hidden="true" className="h-4 w-4" />
            {isAnswering ? "回答中" : "提问"}
          </Button>
        </form>

        <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/45 px-4 py-3 text-xs leading-5 text-muted-foreground">
          <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none text-primary" />
          API Key 可临时填写并随本次请求发送到本地后端；留空则从后端 .env 读取。联网搜索只发送搜索 query，不发送整篇 PDF。
        </div>

        {error ? (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
            <AlertCircle aria-hidden="true" className="h-4 w-4 text-primary" />
            {error}
          </div>
        ) : null}

        {answerResult ? <AnswerResult result={answerResult} /> : null}
      </CardContent>
    </Card>
  );
}

type ProviderInputProps = {
  isSecret?: boolean;
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
};

function ProviderInput({ isSecret = false, label, onChange, placeholder, value }: ProviderInputProps) {
  return (
    <label className="grid gap-1 text-xs font-medium text-muted-foreground">
      {label}
      <input
        className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type={isSecret ? "password" : "text"}
        value={value}
      />
    </label>
  );
}

type NumberInputProps = {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  value: number;
};

function NumberInput({ label, max, min, onChange, value }: NumberInputProps) {
  return (
    <label className="grid gap-1 text-xs font-medium text-muted-foreground">
      {label}
      <input
        className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
        max={max}
        min={min}
        onChange={(event) => onChange(Number(event.target.value))}
        type="number"
        value={value}
      />
    </label>
  );
}

function AnswerResult({ result }: { result: LiteratureAnswerResponse }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="space-y-4 rounded-lg border border-border bg-background/70 p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="muted">{result.retrieval.modelProvider}</Badge>
          <Badge variant="outline">{result.retrieval.embeddingModel}</Badge>
          <span>{result.retrieval.resultCount} sources</span>
          {result.retrieval.webSearchEnabled ? (
            <Badge variant="outline">{result.retrieval.webSearchResultCount} web</Badge>
          ) : null}
        </div>
        <div className="whitespace-pre-wrap text-sm leading-7 text-foreground">{result.answer}</div>

        {result.evidenceMap.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Evidence map</h3>
            {result.evidenceMap.map((item) => (
              <article className="rounded-lg bg-muted/45 px-3 py-2" key={`${item.claim}-${item.sourceIds.join("-")}`}>
                <p className="text-sm leading-6 text-foreground">{item.claim}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">{item.confidence}</Badge>
                  <span>{item.sourceIds.join(", ")}</span>
                  {item.note ? <span>{item.note}</span> : null}
                </div>
              </article>
            ))}
          </div>
        ) : null}

        {result.limitations.length > 0 ? (
          <div className="space-y-2 rounded-lg border border-border bg-muted/35 p-3">
            <h3 className="text-sm font-semibold text-foreground">复核提示</h3>
            {result.limitations.map((limitation) => (
              <p className="text-xs leading-5 text-muted-foreground" key={limitation}>
                {limitation}
              </p>
            ))}
          </div>
        ) : null}
      </section>

      <aside className="space-y-3">
        <h3 className="text-sm font-semibold text-foreground">来源</h3>
        {result.sources.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-muted/45 p-4 text-sm text-muted-foreground">
            没有可展示来源。
          </div>
        ) : null}
        {result.sources.map((source) => (
          <SourceCard key={source.sourceId} source={source} />
        ))}
      </aside>
    </div>
  );
}

type SourceCardProps = {
  source: LiteratureAnswerResponse["sources"][number];
};

function SourceCard({ source }: SourceCardProps) {
  if (source.sourceType === "web_search") {
    return (
      <article className="rounded-lg border border-border bg-background/70 p-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          <Badge variant="outline">{source.sourceId}</Badge>
          <span>Web</span>
          {source.rank ? <span>Rank {source.rank}</span> : null}
        </div>
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Globe2 aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
          <span className="truncate">{source.sourceName ?? "联网来源"}</span>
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
        <p className="mt-2 line-clamp-5 text-xs leading-5 text-foreground">{source.snippet}</p>
      </article>
    );
  }

  return (
    <article className="rounded-lg border border-border bg-background/70 p-3">
      <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        <Badge variant="outline">{source.sourceId}</Badge>
        <span>Score {source.score.toFixed(3)}</span>
        <span>页码 {formatPageRange(source.sourcePageStart, source.sourcePageEnd)}</span>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <FileText aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
        <span className="truncate">Paper {source.paperId}</span>
      </div>
      {source.sectionTitle ? (
        <p className="mt-2 truncate text-sm font-medium text-foreground">{source.sectionTitle}</p>
      ) : null}
      <p className="mt-2 line-clamp-5 text-xs leading-5 text-foreground">{source.snippet}</p>
    </article>
  );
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
