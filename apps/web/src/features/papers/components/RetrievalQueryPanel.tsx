"use client";

import { FormEvent, useState } from "react";
import { AlertCircle, Search } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { queryRetrieval } from "../services/retrievalService";
import type { EmbeddingProviderConfig, RetrievalQueryResponse } from "../types/retrieval";

type RetrievalQueryPanelProps = {
  providerConfig: EmbeddingProviderConfig;
  onProviderConfigChange: (config: EmbeddingProviderConfig) => void;
};

export function RetrievalQueryPanel({ providerConfig, onProviderConfigChange }: RetrievalQueryPanelProps) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<RetrievalQueryResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 2) {
      setError("请输入至少 2 个字符的问题");
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      const nextResult = await queryRetrieval({
        query: normalizedQuery,
        topK: 8,
        providerConfig,
      });
      setResult(nextResult);
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "文献检索失败");
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Retrieval</p>
          <h2 className="mt-2 text-xl font-semibold text-foreground">文献片段检索</h2>
        </div>
        <Badge variant="outline">LiteLLM + pgvector</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Provider
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
              onChange={(event) => onProviderConfigChange({ ...providerConfig, provider: event.target.value })}
              placeholder="gemini / openai / jina"
              value={providerConfig.provider}
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Model
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
              onChange={(event) => onProviderConfigChange({ ...providerConfig, model: event.target.value })}
              placeholder="gemini/gemini-embedding-001"
              value={providerConfig.model}
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            API Key
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
              onChange={(event) => onProviderConfigChange({ ...providerConfig, apiKey: event.target.value })}
              placeholder="留空则使用后端 .env"
              type="password"
              value={providerConfig.apiKey ?? ""}
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Dimension
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
              min={1}
              onChange={(event) => onProviderConfigChange({ ...providerConfig, dimension: Number(event.target.value) })}
              type="number"
              value={providerConfig.dimension}
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground md:col-span-2">
            Base URL
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
              onChange={(event) => onProviderConfigChange({ ...providerConfig, baseUrl: event.target.value })}
              placeholder="OpenAI-compatible provider 可填写，Gemini 可留空"
              value={providerConfig.baseUrl ?? ""}
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Timeout
            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
              min={5}
              onChange={(event) =>
                onProviderConfigChange({ ...providerConfig, timeoutSeconds: Number(event.target.value) })
              }
              type="number"
              value={providerConfig.timeoutSeconds}
            />
          </label>
        </div>

        <form className="grid gap-3 sm:grid-cols-[1fr_auto]" onSubmit={handleSubmit}>
          <input
            className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:ring-2 focus:ring-ring"
            maxLength={1000}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="输入研究问题，检索文献库中的相关片段"
            value={query}
          />
          <Button disabled={isSearching} type="submit">
            <Search aria-hidden="true" className="h-4 w-4" />
            {isSearching ? "检索中" : "检索"}
          </Button>
        </form>

        <p className="text-xs leading-5 text-muted-foreground">
          API Key 可临时填写并随本次请求发送；留空则从后端 .env 读取。入库和检索请使用同一 provider、model 和 dimension，避免向量空间不一致。
        </p>

        {error ? (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
            <AlertCircle aria-hidden="true" className="h-4 w-4 text-primary" />
            {error}
          </div>
        ) : null}

        {result ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="muted">{result.modelProvider}</Badge>
              <Badge variant="outline">{result.embeddingModel}</Badge>
              <span>{result.embeddingDimension} dimensions</span>
            </div>

            {result.results.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/45 p-5 text-sm text-muted-foreground">
                没有检索到足够相关的片段。
              </div>
            ) : null}

            {result.results.map((chunk) => (
              <article className="rounded-xl border border-border bg-background/70 p-4" key={chunk.chunkId}>
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <span>Score {chunk.score.toFixed(3)}</span>
                  <span>Paper {chunk.paperId}</span>
                  <span>Chunk {chunk.chunkIndex + 1}</span>
                  <span>页码 {formatPageRange(chunk.sourcePageStart, chunk.sourcePageEnd)}</span>
                  <span>{chunk.parseQuality}</span>
                </div>
                {chunk.sectionTitle ? (
                  <p className="mt-2 truncate text-sm font-medium text-foreground">{chunk.sectionTitle}</p>
                ) : null}
                <p className="mt-2 line-clamp-4 text-sm leading-6 text-foreground">{chunk.chunkText}</p>
              </article>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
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
