"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileSearch,
  FileText,
  FolderOpen,
  ListTree,
  PlayCircle,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { AnimatedList } from "@/components/magicui/AnimatedList";
import { BentoCard, BentoGrid } from "@/components/magicui/BentoGrid";
import { BlurFade } from "@/components/magicui/BlurFade";
import { NumberTicker } from "@/components/magicui/NumberTicker";
import { ProgressiveBlur } from "@/components/magicui/ProgressiveBlur";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Separator } from "@/components/ui/Separator";
import {
  buildPaperChunks,
  getPaperChunks,
  getPaperParseResult,
  listPapers,
  parsePaper,
  uploadPapers,
} from "../services/paperService";
import { buildPaperEmbeddings } from "../services/retrievalService";
import { RetrievalQueryPanel } from "./RetrievalQueryPanel";
import type { Paper, PaperChunkListResponse, PaperParseResult, PaperUploadFailure } from "../types/paper";
import type { EmbeddingProviderConfig } from "../types/retrieval";

const acceptedExtensions = [".pdf", ".doc", ".docx", ".txt", ".md", ".csv", ".xls", ".xlsx"];

export function PaperUploadPanel() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState<PaperUploadFailure[]>([]);
  const [parsingPaperIds, setParsingPaperIds] = useState<Set<string>>(() => new Set());
  const [chunkingPaperIds, setChunkingPaperIds] = useState<Set<string>>(() => new Set());
  const [embeddingPaperIds, setEmbeddingPaperIds] = useState<Set<string>>(() => new Set());
  const [parseResults, setParseResults] = useState<Record<string, PaperParseResult>>({});
  const [chunkResults, setChunkResults] = useState<Record<string, PaperChunkListResponse>>({});
  const [embeddingProviderConfig, setEmbeddingProviderConfig] = useState<EmbeddingProviderConfig>({
    provider: "gemini",
    model: "gemini/gemini-embedding-001",
    apiKey: "",
    baseUrl: "",
    dimension: 768,
    timeoutSeconds: 30,
  });

  const acceptValue = useMemo(() => acceptedExtensions.join(","), []);

  useEffect(() => {
    void refreshPapers();
  }, []);

  async function refreshPapers() {
    setIsLoading(true);
    setError(null);

    try {
      const nextPapers = await listPapers();
      setPapers(nextPapers);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "资料列表加载失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    if (selectedFiles.length === 0) {
      return;
    }

    setIsUploading(true);
    setError(null);
    setMessage(null);
    setFailures([]);

    try {
      const result = await uploadPapers(selectedFiles);

      if (result.papers.length > 0) {
        setPapers((currentPapers) => [...result.papers, ...currentPapers]);
      }

      setFailures(result.failures);
      setMessage(
        result.failures.length > 0
          ? `完成 ${result.papers.length} 个，失败 ${result.failures.length} 个`
          : `已归档 ${result.papers.length} 个文件`,
      );
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "资料上传失败");
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }

  async function handleParsePaper(paper: Paper) {
    setParsingPaperIds((currentIds) => new Set(currentIds).add(paper.id));
    setError(null);
    setMessage(null);

    try {
      const parseResponse = await parsePaper(paper.id);
      setPapers((currentPapers) =>
        currentPapers.map((currentPaper) =>
          currentPaper.id === parseResponse.paper.id ? parseResponse.paper : currentPaper,
        ),
      );

      const parseResult = await getPaperParseResult(paper.id);
      setParseResults((currentResults) => ({
        ...currentResults,
        [paper.id]: parseResult,
      }));
      setMessage(`已完成解析：${parseResult.paper.sectionCount} 个章节，${parseResult.paper.chunkCount} 个片段`);
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "资料解析失败");
      await refreshPapers();
    } finally {
      setParsingPaperIds((currentIds) => {
        const nextIds = new Set(currentIds);
        nextIds.delete(paper.id);
        return nextIds;
      });
    }
  }

  async function handleLoadParseResult(paper: Paper) {
    setError(null);

    try {
      const parseResult = await getPaperParseResult(paper.id);
      setParseResults((currentResults) => ({
        ...currentResults,
        [paper.id]: parseResult,
      }));
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "解析结果加载失败");
    }
  }

  async function handleBuildChunks(paper: Paper) {
    setChunkingPaperIds((currentIds) => new Set(currentIds).add(paper.id));
    setError(null);
    setMessage(null);

    try {
      const chunkResponse = await buildPaperChunks(paper.id);
      setPapers((currentPapers) =>
        currentPapers.map((currentPaper) =>
          currentPaper.id === chunkResponse.paper.id ? chunkResponse.paper : currentPaper,
        ),
      );
      setChunkResults((currentResults) => ({
        ...currentResults,
        [paper.id]: {
          paper: chunkResponse.paper,
          chunks: chunkResponse.chunks,
          total: chunkResponse.total,
          limit: chunkResponse.chunks.length,
          offset: 0,
        },
      }));
      setMessage(`已完成切分：${chunkResponse.total} 个 RAG 片段`);
    } catch (chunkError) {
      setError(chunkError instanceof Error ? chunkError.message : "文档切分失败");
      await refreshPapers();
    } finally {
      setChunkingPaperIds((currentIds) => {
        const nextIds = new Set(currentIds);
        nextIds.delete(paper.id);
        return nextIds;
      });
    }
  }

  async function handleLoadChunks(paper: Paper) {
    setError(null);

    try {
      const chunkResult = await getPaperChunks(paper.id);
      setChunkResults((currentResults) => ({
        ...currentResults,
        [paper.id]: chunkResult,
      }));
    } catch (chunkError) {
      setError(chunkError instanceof Error ? chunkError.message : "文档片段加载失败");
    }
  }

  async function handleBuildEmbeddings(paper: Paper) {
    setEmbeddingPaperIds((currentIds) => new Set(currentIds).add(paper.id));
    setError(null);
    setMessage(null);

    try {
      const embeddingResult = await buildPaperEmbeddings(paper.id, {
        providerConfig: embeddingProviderConfig,
      });
      setMessage(
        `已完成向量入库：${embeddingResult.embeddedCount} 个片段，模型 ${embeddingResult.embeddingModel}`,
      );
    } catch (embeddingError) {
      setError(embeddingError instanceof Error ? embeddingError.message : "文献向量入库失败");
    } finally {
      setEmbeddingPaperIds((currentIds) => {
        const nextIds = new Set(currentIds);
        nextIds.delete(paper.id);
        return nextIds;
      });
    }
  }

  return (
    <div className="grid gap-5">
      <BlurFade>
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge variant="muted">Papers</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-normal text-foreground sm:text-5xl">资料库</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
              把论文、课程资料和研究笔记整理成可追踪的来源记录，并在上传后拆解为章节与片段。
            </p>
          </div>
          <Button disabled={isLoading || isUploading} onClick={() => void refreshPapers()} variant="outline">
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            刷新
          </Button>
        </section>
      </BlurFade>

      <BentoGrid>
        <BentoCard className="lg:col-span-2">
          <FolderOpen aria-hidden="true" className="h-5 w-5 text-primary" />
          <p className="mt-8 text-4xl font-semibold text-foreground">
            <NumberTicker value={papers.length} />
          </p>
          <p className="mt-2 text-sm text-muted-foreground">已归档资料</p>
        </BentoCard>

        <BentoCard className="lg:col-span-2">
          <FileSearch aria-hidden="true" className="h-5 w-5 text-primary" />
          <p className="mt-8 text-lg font-semibold text-foreground">PDF 拆解</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">保留页码、章节和 chunk 来源，暂不调用外部模型。</p>
        </BentoCard>

        <BentoCard className="lg:col-span-2">
          <ShieldCheck aria-hidden="true" className="h-5 w-5 text-primary" />
          <p className="mt-8 text-lg font-semibold text-foreground">本地保存</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            API 只返回相对来源标识，不暴露本地绝对路径。
          </p>
        </BentoCard>
      </BentoGrid>

      <RetrievalQueryPanel
        onProviderConfigChange={setEmbeddingProviderConfig}
        providerConfig={embeddingProviderConfig}
      />

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <Card className="h-fit overflow-hidden">
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Import</p>
                <h2 className="mt-2 text-xl font-semibold text-foreground">导入资料</h2>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Upload aria-hidden="true" className="h-5 w-5" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
              accept={acceptValue}
              className="hidden"
              multiple
              onChange={handleFileChange}
              ref={fileInputRef}
              type="file"
            />
            <button
              className="group relative flex min-h-[210px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/55 p-6 text-center transition hover:bg-muted"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              type="button"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-card text-primary shadow-soft transition group-hover:-translate-y-0.5">
                <Upload aria-hidden="true" className="h-5 w-5" />
              </div>
              <p className="mt-4 text-sm font-medium text-foreground">
                {isUploading ? "正在上传..." : "选择或批量拖入文件"}
              </p>
              <p className="mt-2 max-w-[240px] text-xs leading-5 text-muted-foreground">
                单个文件最大 50 MB。上传后只保存文件和元信息，不自动发送到外部模型。
              </p>
              <ProgressiveBlur className="from-muted" />
            </button>

            <Separator />

            <div className="space-y-2 text-sm text-muted-foreground">
              <p>支持格式：PDF、Word、TXT、MD、CSV、Excel</p>
              <p>解析能力：本阶段仅支持 PDF，并保留页码、章节、片段质量。</p>
            </div>
          </CardContent>
        </Card>

        <Card className="min-h-[560px]">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Archive</p>
              <h2 className="mt-2 text-xl font-semibold text-foreground">最近资料</h2>
            </div>
            <Badge variant="outline">{papers.length} files</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {message ? <StatusMessage icon="success" message={message} /> : null}
            {error ? <StatusMessage icon="error" message={error} /> : null}
            {failures.length > 0 ? <FailureList failures={failures} /> : null}

            {isLoading ? (
              <div className="rounded-xl bg-muted p-5 text-sm text-muted-foreground">正在加载资料列表...</div>
            ) : null}

            {!isLoading && papers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/50 p-10">
                <FileText aria-hidden="true" className="h-8 w-8 text-primary" />
                <p className="mt-4 text-sm font-medium text-foreground">还没有上传资料</p>
                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  上传后会在这里显示资料列表。PDF 可继续解析为可追踪的章节和 chunk。
                </p>
              </div>
            ) : null}

            {papers.length > 0 ? (
              <AnimatedList className="gap-3">
                {papers.map((paper) => (
                  <PaperRow
                    chunkResult={chunkResults[paper.id]}
                    isEmbedding={embeddingPaperIds.has(paper.id)}
                    isChunking={chunkingPaperIds.has(paper.id)}
                    isParsing={parsingPaperIds.has(paper.id)}
                    key={paper.id}
                    onBuildChunks={handleBuildChunks}
                    onBuildEmbeddings={handleBuildEmbeddings}
                    onLoadChunks={handleLoadChunks}
                    onLoadParseResult={handleLoadParseResult}
                    onParsePaper={handleParsePaper}
                    paper={paper}
                    parseResult={parseResults[paper.id]}
                  />
                ))}
              </AnimatedList>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

type PaperRowProps = {
  chunkResult?: PaperChunkListResponse;
  isEmbedding: boolean;
  isChunking: boolean;
  isParsing: boolean;
  onBuildChunks: (paper: Paper) => void;
  onBuildEmbeddings: (paper: Paper) => void;
  onLoadChunks: (paper: Paper) => void;
  onLoadParseResult: (paper: Paper) => void;
  onParsePaper: (paper: Paper) => void;
  paper: Paper;
  parseResult?: PaperParseResult;
};

function PaperRow({
  chunkResult,
  isEmbedding,
  isChunking,
  isParsing,
  onBuildChunks,
  onBuildEmbeddings,
  onLoadChunks,
  onLoadParseResult,
  onParsePaper,
  paper,
  parseResult,
}: PaperRowProps) {
  const canParse = paper.fileExtension.toLowerCase() === "pdf";
  const isParsed = paper.parseStatus === "parsed";

  return (
    <article className="rounded-xl border border-border bg-background/70 p-4 transition hover:bg-muted/40">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FileText aria-hidden="true" className="h-4 w-4 flex-none text-primary" />
            <h3 className="truncate text-sm font-semibold text-foreground">{paper.originalFilename}</h3>
          </div>
          <p className="mt-2 text-xs uppercase tracking-[0.14em] text-muted-foreground">
            {paper.fileExtension.toUpperCase()} / {formatBytes(paper.sizeBytes)} / {paper.mimeType}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">来源标识：{paper.storageKey}</p>
        </div>
        <div className="flex flex-col gap-2 text-left text-xs text-muted-foreground sm:items-end sm:text-right">
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <Badge className="w-fit" variant="muted">
              {parseStatusLabel(paper.parseStatus)}
            </Badge>
            {paper.parseQuality ? <Badge variant="outline">{paper.parseQuality}</Badge> : null}
          </div>
          <span>{formatDate(paper.createdAt)}</span>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <Button
              disabled={!canParse || isParsing}
              onClick={() => void onParsePaper(paper)}
              size="sm"
              variant={isParsed ? "outline" : "primary"}
            >
              <PlayCircle aria-hidden="true" className="h-4 w-4" />
              {isParsing ? "解析中" : isParsed ? "重新解析" : "解析"}
            </Button>
            <Button disabled={!isParsed} onClick={() => void onLoadParseResult(paper)} size="sm" variant="outline">
              <FileSearch aria-hidden="true" className="h-4 w-4" />
              查看结果
            </Button>
            <Button disabled={!isParsed || isChunking} onClick={() => void onBuildChunks(paper)} size="sm" variant="outline">
              <Scissors aria-hidden="true" className="h-4 w-4" />
              {isChunking ? "切分中" : "切分"}
            </Button>
            <Button disabled={!isParsed || paper.chunkCount === 0} onClick={() => void onLoadChunks(paper)} size="sm" variant="outline">
              <ListTree aria-hidden="true" className="h-4 w-4" />
              查看 chunk
            </Button>
            <Button
              disabled={!isParsed || paper.chunkCount === 0 || isEmbedding}
              onClick={() => void onBuildEmbeddings(paper)}
              size="sm"
              variant="outline"
            >
              <Database aria-hidden="true" className="h-4 w-4" />
              {isEmbedding ? "入库中" : "向量入库"}
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 rounded-lg bg-muted/45 p-3 text-xs text-muted-foreground sm:grid-cols-3">
        <ParseMetric label="章节" value={paper.sectionCount} />
        <ParseMetric label="片段" value={paper.chunkCount} />
        <ParseMetric label="解析时间" value={paper.parsedAt ? formatDate(paper.parsedAt) : "未解析"} />
      </div>

      {paper.parseErrorMessage ? (
        <p className="mt-3 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          {paper.parseErrorCode} / {paper.parseErrorMessage}
        </p>
      ) : null}

      {parseResult ? <ParseResultPreview parseResult={parseResult} /> : null}
      {chunkResult ? <ChunkResultPreview chunkResult={chunkResult} /> : null}
    </article>
  );
}

function ParseMetric({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

function ParseResultPreview({ parseResult }: { parseResult: PaperParseResult }) {
  return (
    <div className="mt-4 space-y-3 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ListTree aria-hidden="true" className="h-4 w-4 text-primary" />
          <p className="text-sm font-medium text-foreground">解析预览</p>
        </div>
        <Badge variant="outline">{parseResult.chunks.length} preview chunks</Badge>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {parseResult.sections.slice(0, 4).map((section) => (
          <div className="rounded-lg bg-muted/55 px-3 py-2" key={section.id}>
            <p className="truncate text-xs font-medium text-foreground">{section.title}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              页码 {formatPageRange(section.sourcePageStart, section.sourcePageEnd)}
            </p>
          </div>
        ))}
      </div>
      {parseResult.chunks.slice(0, 2).map((chunk) => (
        <div className="rounded-lg bg-muted/45 px-3 py-2" key={chunk.id}>
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Chunk {chunk.chunkIndex + 1} / 页码 {formatPageRange(chunk.sourcePageStart, chunk.sourcePageEnd)}
          </p>
          <p className="mt-2 line-clamp-3 text-xs leading-5 text-foreground">{chunk.chunkText}</p>
        </div>
      ))}
    </div>
  );
}

function ChunkResultPreview({ chunkResult }: { chunkResult: PaperChunkListResponse }) {
  return (
    <div className="mt-4 space-y-3 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Scissors aria-hidden="true" className="h-4 w-4 text-primary" />
          <p className="text-sm font-medium text-foreground">RAG 切分预览</p>
        </div>
        <Badge variant="outline">
          {chunkResult.chunks.length}/{chunkResult.total} chunks
        </Badge>
      </div>
      {chunkResult.chunks.slice(0, 3).map((chunk) => (
        <div className="rounded-lg bg-muted/45 px-3 py-2" key={chunk.id}>
          <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            <span>Chunk {chunk.chunkIndex + 1}</span>
            <span>页码 {formatPageRange(chunk.sourcePageStart, chunk.sourcePageEnd)}</span>
            <span>{chunk.parseQuality}</span>
          </div>
          {chunk.sectionTitle ? (
            <p className="mt-2 truncate text-xs font-medium text-foreground">{chunk.sectionTitle}</p>
          ) : null}
          <p className="mt-2 line-clamp-3 text-xs leading-5 text-foreground">{chunk.chunkText}</p>
        </div>
      ))}
    </div>
  );
}

function StatusMessage({ icon, message }: { icon: "success" | "error"; message: string }) {
  const Icon = icon === "success" ? CheckCircle2 : AlertCircle;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
      <Icon aria-hidden="true" className="h-4 w-4 text-primary" />
      {message}
    </div>
  );
}

function FailureList({ failures }: { failures: PaperUploadFailure[] }) {
  return (
    <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
      {failures.map((failure) => (
        <div className="rounded-lg bg-card px-3 py-2" key={failure.filename}>
          <p className="text-sm font-medium text-foreground">{failure.filename}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {failure.code} / {failure.message}
          </p>
        </div>
      ))}
    </div>
  );
}

function formatBytes(sizeBytes: number): string {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`;
  }

  if (sizeBytes < 1024 * 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }

  return `${(sizeBytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function parseStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    not_parsed: "未解析",
    parsing: "解析中",
    parsed: "已解析",
    parse_failed: "解析失败",
  };

  return labels[status] ?? status;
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
