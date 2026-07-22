"use client";

import { FormEvent, useState } from "react";
import { AlertCircle, Search } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { queryRetrieval } from "../services/retrievalService";
import type { RetrievalQueryResponse } from "../types/retrieval";

export function RetrievalQueryPanel() {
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
        <Badge variant="outline">Default embedding</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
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
          检索会使用设置页中的默认 embedding 配置。入库和检索必须保持同一 provider、model 和 768 维向量空间。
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
