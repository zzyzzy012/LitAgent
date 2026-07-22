"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileText,
  ListTree,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { deletePaper, getPaperChunks, listPapers, startPaperIngest, uploadPapers } from "../services/paperService";
import type { Paper, PaperChunkListResponse, PaperIngestJob, PaperUploadFailure } from "../types/paper";

const acceptedExtensions = [".pdf", ".doc", ".docx", ".txt", ".md", ".csv", ".xls", ".xlsx"];
type StatusFilter = "all" | "processing" | "ready" | "failed" | "pending" | "archived";
type TypeFilter = "all" | "pdf" | "other";

type PaperStatusInfo = {
  key: Exclude<StatusFilter, "all">;
  label: string;
  badgeVariant: "default" | "muted" | "outline";
  message?: string;
};

/**
 * 资料库页面：负责上传文件、观察后端 ingest 队列状态、筛选资料，并提供分片预览和删除入口。
 * PDF 解析、切分、向量入库都由后端任务完成，前端只展示状态和触发明确的用户操作。
 */
export function PaperUploadPanel() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState<PaperUploadFailure[]>([]);
  const [chunkResults, setChunkResults] = useState<Record<string, PaperChunkListResponse>>({});
  const [deletingPaperIds, setDeletingPaperIds] = useState<Set<string>>(() => new Set());
  const [selectedPaperIds, setSelectedPaperIds] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [yearFilter, setYearFilter] = useState("all");
  const acceptValue = useMemo(() => acceptedExtensions.join(","), []);

  useEffect(() => {
    void refreshPapers({ showLoading: true });
  }, []);

  const hasActiveJobs = useMemo(() => papers.some((paper) => isJobActive(paper.latestIngestJob)), [papers]);

  useEffect(() => {
    if (!hasActiveJobs) {
      return;
    }

    // 有队列中或运行中的任务时轮询列表，让解析、切分、向量入库状态能在页面上持续更新。
    const timer = window.setInterval(() => {
      void refreshPapers({ showLoading: false });
    }, 3000);

    return () => window.clearInterval(timer);
  }, [hasActiveJobs]);

  const yearOptions = useMemo(() => {
    const years = papers
      .map((paper) => paper.publishedYear)
      .filter((year): year is number => typeof year === "number")
      .sort((left, right) => right - left);

    return Array.from(new Set(years));
  }, [papers]);

  const filteredPapers = useMemo(() => {
    return papers.filter((paper) => {
      const statusInfo = getPaperStatusInfo(paper);
      const query = searchQuery.trim().toLowerCase();
      const searchableText = [
        paper.originalFilename,
        paper.title,
        paper.authors?.join(" "),
        paper.publishedYear?.toString(),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (query && !searchableText.includes(query)) {
        return false;
      }
      if (statusFilter !== "all" && statusInfo.key !== statusFilter) {
        return false;
      }
      if (typeFilter === "pdf" && !isPdfPaper(paper)) {
        return false;
      }
      if (typeFilter === "other" && isPdfPaper(paper)) {
        return false;
      }
      if (yearFilter === "unknown" && paper.publishedYear !== null) {
        return false;
      }
      if (yearFilter !== "all" && yearFilter !== "unknown" && paper.publishedYear !== Number(yearFilter)) {
        return false;
      }

      return true;
    });
  }, [papers, searchQuery, statusFilter, typeFilter, yearFilter]);

  const selectablePapers = useMemo(
    () => filteredPapers.filter((paper) => !isJobRunning(paper.latestIngestJob)),
    [filteredPapers],
  );
  const selectedPapers = useMemo(() => papers.filter((paper) => selectedPaperIds.has(paper.id)), [papers, selectedPaperIds]);
  const selectedFailedPapers = selectedPapers.filter(canRetryPaper);
  const allFailedPapers = papers.filter(canRetryPaper);
  const allVisibleSelected = selectablePapers.length > 0 && selectablePapers.every((paper) => selectedPaperIds.has(paper.id));

  // 列表刷新用于页面加载、轮询和用户手动刷新；失败时只显示后端整理过的友好错误。
  async function refreshPapers(options: { showLoading: boolean } = { showLoading: true }) {
    if (options.showLoading) {
      setIsLoading(true);
    }
    setError(null);

    try {
      setPapers(await listPapers());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "资料列表加载失败");
    } finally {
      if (options.showLoading) {
        setIsLoading(false);
      }
    }
  }

  // 上传使用 FormData 直接交给后端，后端负责保存文件、生成 storage_key，并把 PDF 加入处理队列。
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
      setFailures(result.failures);
      setPapers((currentPapers) => [...result.papers, ...currentPapers]);
      setMessage(
        result.failures.length > 0
          ? `上传完成 ${result.papers.length} 个，失败 ${result.failures.length} 个；PDF 已加入后端处理队列`
          : `已上传 ${result.papers.length} 个文件，PDF 已加入后端处理队列`,
      );
      await refreshPapers({ showLoading: false });
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "资料上传失败");
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }

  // 分片预览按资料懒加载，避免资料列表首次渲染时一次性拉取大量 chunk 文本。
  async function handleLoadChunks(paper: Paper) {
    setError(null);

    if (chunkResults[paper.id]) {
      setChunkResults((currentResults) => {
        const nextResults = { ...currentResults };
        delete nextResults[paper.id];
        return nextResults;
      });
      return;
    }

    try {
      const chunkResult = await getPaperChunks(paper.id);
      setChunkResults((currentResults) => ({
        ...currentResults,
        [paper.id]: chunkResult,
      }));
    } catch (chunkError) {
      setError(chunkError instanceof Error ? chunkError.message : "资料分片加载失败");
    }
  }

  // 只允许失败的 PDF 重新入队；非 PDF 当前只是归档资料，没有解析/向量入库重试流程。
  async function handleRetryPapers(papersToRetry: Paper[]) {
    const retryablePapers = papersToRetry.filter(canRetryPaper);
    if (retryablePapers.length === 0) {
      return;
    }

    setMessage(`正在重新加入 ${retryablePapers.length} 个失败任务`);
    setError(null);

    try {
      await Promise.all(retryablePapers.map((paper) => startPaperIngest(paper.id)));
      await refreshPapers({ showLoading: false });
      setMessage(`已重新加入 ${retryablePapers.length} 个处理任务`);
    } catch (retryError) {
      setError(retryError instanceof Error ? retryError.message : "任务重试失败");
      await refreshPapers({ showLoading: false });
    }
  }

  // 删除资料会连带删除分片和向量数据，所以这里保留浏览器确认，并禁止删除正在处理的任务。
  async function handleDeletePapers(papersToDelete: Paper[]) {
    const deletablePapers = papersToDelete.filter((paper) => !isJobRunning(paper.latestIngestJob));
    if (deletablePapers.length === 0) {
      return;
    }

    const confirmed = window.confirm(
      `确定删除 ${deletablePapers.length} 个资料文件吗？这会同时删除分片和向量数据。`,
    );
    if (!confirmed) {
      return;
    }

    setDeletingPaperIds((currentIds) => {
      const nextIds = new Set(currentIds);
      deletablePapers.forEach((paper) => nextIds.add(paper.id));
      return nextIds;
    });
    setError(null);
    setMessage(null);

    try {
      for (const paper of deletablePapers) {
        await deletePaper(paper.id);
      }

      const deletedIds = new Set(deletablePapers.map((paper) => paper.id));
      setPapers((currentPapers) => currentPapers.filter((paper) => !deletedIds.has(paper.id)));
      setSelectedPaperIds((currentIds) => {
        const nextIds = new Set(currentIds);
        deletedIds.forEach((paperId) => nextIds.delete(paperId));
        return nextIds;
      });
      setChunkResults((currentResults) => {
        const nextResults = { ...currentResults };
        deletedIds.forEach((paperId) => {
          delete nextResults[paperId];
        });
        return nextResults;
      });
      setMessage(`已删除 ${deletablePapers.length} 个资料文件`);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "资料删除失败");
      await refreshPapers({ showLoading: false });
    } finally {
      setDeletingPaperIds((currentIds) => {
        const nextIds = new Set(currentIds);
        deletablePapers.forEach((paper) => nextIds.delete(paper.id));
        return nextIds;
      });
    }
  }

  function togglePaperSelection(paperId: string, checked: boolean) {
    setSelectedPaperIds((currentIds) => {
      const nextIds = new Set(currentIds);
      if (checked) {
        nextIds.add(paperId);
      } else {
        nextIds.delete(paperId);
      }
      return nextIds;
    });
  }

  function toggleAllVisibleSelection(checked: boolean) {
    setSelectedPaperIds((currentIds) => {
      const nextIds = new Set(currentIds);
      selectablePapers.forEach((paper) => {
        if (checked) {
          nextIds.add(paper.id);
        } else {
          nextIds.delete(paper.id);
        }
      });
      return nextIds;
    });
  }

  function clearFilters() {
    setSearchQuery("");
    setStatusFilter("all");
    setTypeFilter("all");
    setYearFilter("all");
  }

  return (
    <div className="grid gap-5">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-normal text-foreground sm:text-5xl">资料库</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
            管理上传资料，对资料进行解析、切分、入库处理。
          </p>
        </div>
        <Button disabled={isLoading || isUploading} onClick={() => void refreshPapers()} variant="outline">
          <RefreshCw aria-hidden="true" className="h-4 w-4" />
          刷新
        </Button>
      </section>

      <Card className="overflow-hidden">
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-foreground">批量上传资料</h2>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Upload aria-hidden="true" className="h-5 w-5" />
          </div>
        </CardHeader>
        <CardContent>
          <input
            accept={acceptValue}
            className="hidden"
            multiple
            onChange={handleFileChange}
            ref={fileInputRef}
            type="file"
          />
          <button
            className="flex min-h-[220px] w-full flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/45 p-8 text-center transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-70"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            type="button"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-card text-primary shadow-soft">
              <Upload aria-hidden="true" className="h-6 w-6" />
            </div>
            <p className="mt-4 text-base font-medium text-foreground">
              {isUploading ? "正在上传并加入队列..." : "选择或批量拖入文件"}
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              单个文件最大 50 MB。PDF 会进入后端 ingest 队列；Word、TXT、表格类文件先归档管理。
            </p>
          </button>
        </CardContent>
      </Card>

      {message ? <StatusMessage icon="success" message={message} /> : null}
      {error ? <StatusMessage icon="error" message={error} /> : null}
      {failures.length > 0 ? <FailureList failures={failures} /> : null}

      <Card className="min-h-[520px]">
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-foreground">资料文件</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{papers.length} files</Badge>
              <Badge variant={allFailedPapers.length > 0 ? "muted" : "outline"}>{allFailedPapers.length} failed</Badge>
            </div>
          </div>

          <div className="grid gap-3 xl:grid-cols-[minmax(260px,1fr)_170px_150px_150px_auto]">
            <label className="flex h-10 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm text-muted-foreground">
              <Search aria-hidden="true" className="h-4 w-4" />
              <input
                className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="按标题、作者、年份或文件名搜索"
                value={searchQuery}
              />
            </label>
            <select
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none"
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              value={statusFilter}
            >
              <option value="all">全部状态</option>
              <option value="processing">处理中</option>
              <option value="ready">可提问</option>
              <option value="failed">处理失败</option>
              <option value="pending">待处理</option>
              <option value="archived">已归档</option>
            </select>
            <select
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none"
              onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
              value={typeFilter}
            >
              <option value="all">全部类型</option>
              <option value="pdf">PDF</option>
              <option value="other">其他格式</option>
            </select>
            <select
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none"
              onChange={(event) => setYearFilter(event.target.value)}
              value={yearFilter}
            >
              <option value="all">全部年份</option>
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
              <option value="unknown">年份未知</option>
            </select>
            <Button onClick={clearFilters} type="button" variant="outline">
              <XCircle aria-hidden="true" className="h-4 w-4" />
              清空
            </Button>
          </div>

          <BulkActionBar
            allFailedCount={allFailedPapers.length}
            onDeleteSelected={() => void handleDeletePapers(selectedPapers)}
            onRetryAllFailed={() => void handleRetryPapers(allFailedPapers)}
            onRetrySelected={() => void handleRetryPapers(selectedFailedPapers)}
            selectedCount={selectedPapers.length}
            selectedFailedCount={selectedFailedPapers.length}
          />
        </CardHeader>

        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="rounded-lg bg-muted p-5 text-sm text-muted-foreground">正在加载资料列表...</div>
          ) : null}

          {!isLoading && papers.length === 0 ? <EmptyState /> : null}

          {!isLoading && papers.length > 0 ? (
            <div className="overflow-hidden rounded-lg border border-border">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-sm">
                  <thead className="bg-muted/70 text-left text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    <tr>
                      <th className="w-12 px-4 py-3">
                        <input
                          aria-label="选择当前筛选结果"
                          checked={allVisibleSelected}
                          disabled={selectablePapers.length === 0}
                          onChange={(event) => toggleAllVisibleSelection(event.target.checked)}
                          type="checkbox"
                        />
                      </th>
                      <th className="px-4 py-3">资料</th>
                      <th className="px-4 py-3">作者</th>
                      <th className="px-4 py-3">年份</th>
                      <th className="px-4 py-3">状态</th>
                      <th className="px-4 py-3">分片</th>
                      <th className="px-4 py-3">上传时间</th>
                      <th className="px-4 py-3 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-background/60">
                    {filteredPapers.map((paper) => (
                      <PaperTableRow
                        chunkResult={chunkResults[paper.id]}
                        isDeleting={deletingPaperIds.has(paper.id)}
                        isSelected={selectedPaperIds.has(paper.id)}
                        key={paper.id}
                        onDelete={(paperToDelete) => void handleDeletePapers([paperToDelete])}
                        onLoadChunks={(paperToLoad) => void handleLoadChunks(paperToLoad)}
                        onRetry={(paperToRetry) => void handleRetryPapers([paperToRetry])}
                        onToggleSelected={togglePaperSelection}
                        paper={paper}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredPapers.length === 0 ? (
                <div className="border-t border-border bg-muted/35 p-8 text-sm text-muted-foreground">
                  没有匹配当前筛选条件的资料。
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

type BulkActionBarProps = {
  allFailedCount: number;
  onDeleteSelected: () => void;
  onRetryAllFailed: () => void;
  onRetrySelected: () => void;
  selectedCount: number;
  selectedFailedCount: number;
};

// 批量操作栏只在选中资料或存在失败任务时出现，避免平时占用资料列表的阅读空间。
function BulkActionBar({
  allFailedCount,
  onDeleteSelected,
  onRetryAllFailed,
  onRetrySelected,
  selectedCount,
  selectedFailedCount,
}: BulkActionBarProps) {
  if (selectedCount === 0 && allFailedCount === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/35 p-3 md:flex-row md:items-center md:justify-between">
      <p className="text-sm text-muted-foreground">
        已选择 <span className="font-medium text-foreground">{selectedCount}</span> 个资料
        {selectedFailedCount > 0 ? `，其中 ${selectedFailedCount} 个可重试` : ""}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={selectedFailedCount === 0} onClick={onRetrySelected} size="sm" type="button" variant="outline">
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          重试选中失败项
        </Button>
        <Button disabled={allFailedCount === 0} onClick={onRetryAllFailed} size="sm" type="button" variant="outline">
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          重试全部失败项
        </Button>
        <Button disabled={selectedCount === 0} onClick={onDeleteSelected} size="sm" type="button" variant="outline">
          <Trash2 aria-hidden="true" className="h-4 w-4" />
          删除选中
        </Button>
      </div>
    </div>
  );
}

type PaperTableRowProps = {
  chunkResult?: PaperChunkListResponse;
  isDeleting: boolean;
  isSelected: boolean;
  onDelete: (paper: Paper) => void;
  onLoadChunks: (paper: Paper) => void;
  onRetry: (paper: Paper) => void;
  onToggleSelected: (paperId: string, checked: boolean) => void;
  paper: Paper;
};

// 单行资料展示把文件元信息、解析状态、分片入口和高风险删除操作集中在一起。
function PaperTableRow({
  chunkResult,
  isDeleting,
  isSelected,
  onDelete,
  onLoadChunks,
  onRetry,
  onToggleSelected,
  paper,
}: PaperTableRowProps) {
  const isRunning = isJobRunning(paper.latestIngestJob);
  const isRetryable = canRetryPaper(paper);
  const canViewChunks = paper.chunkCount > 0;
  const isChunksExpanded = Boolean(chunkResult);
  const statusInfo = getPaperStatusInfo(paper);
  const displayTitle = paper.title || paper.originalFilename;

  return (
    <>
      <tr className="align-top transition hover:bg-muted/30">
        <td className="px-4 py-4">
          <input
            aria-label={`选择 ${paper.originalFilename}`}
            checked={isSelected}
            disabled={isRunning}
            onChange={(event) => onToggleSelected(paper.id, event.target.checked)}
            type="checkbox"
          />
        </td>
        <td className="max-w-[300px] px-4 py-4">
          <div className="flex items-start gap-2">
            <FileText aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none text-primary" />
            <div className="min-w-0">
              <p className="line-clamp-2 font-medium text-foreground">{displayTitle}</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">{paper.originalFilename}</p>
              {statusInfo.message ? (
                <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{statusInfo.message}</p>
              ) : null}
            </div>
          </div>
        </td>
        <td className="max-w-[180px] px-4 py-4 text-muted-foreground">
          <span className="line-clamp-2">{formatAuthors(paper.authors)}</span>
        </td>
        <td className="px-4 py-4 text-muted-foreground">{paper.publishedYear ?? "未知"}</td>
        <td className="px-4 py-4">
          <Badge variant={statusInfo.badgeVariant}>{statusInfo.label}</Badge>
          {paper.parseQuality ? (
            <Badge className="mt-2" variant="outline">
              {paper.parseQuality}
            </Badge>
          ) : null}
        </td>
        <td className="px-4 py-4 text-muted-foreground">
          <span className="font-medium text-foreground">{paper.chunkCount}</span>
          <span className="ml-1">chunks</span>
        </td>
        <td className="px-4 py-4 text-muted-foreground">{formatDate(paper.createdAt)}</td>
        <td className="px-4 py-4">
          <div className="flex justify-end gap-2">
            <Button
              aria-label={isChunksExpanded ? "收起分片" : "查看分片"}
              disabled={!canViewChunks || isRunning}
              onClick={() => onLoadChunks(paper)}
              size="icon"
              type="button"
              variant="outline"
            >
              <ListTree aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              aria-label="重试处理"
              disabled={!isRetryable}
              onClick={() => onRetry(paper)}
              size="icon"
              type="button"
              variant="outline"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              aria-label="删除资料"
              disabled={isDeleting || isRunning}
              onClick={() => onDelete(paper)}
              size="icon"
              type="button"
              variant="outline"
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </Button>
          </div>
        </td>
      </tr>
      {chunkResult ? (
        <tr>
          <td className="bg-muted/20 px-4 py-4" colSpan={8}>
            <ChunkResultPreview chunkResult={chunkResult} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

// 分片预览保留 chunk 顺序、页码和解析质量，让用户能判断后续问答引用是否可信。
function ChunkResultPreview({ chunkResult }: { chunkResult: PaperChunkListResponse }) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Database aria-hidden="true" className="h-4 w-4 text-primary" />
          <p className="text-sm font-medium text-foreground">资料分片</p>
        </div>
        <Badge variant="outline">
          {chunkResult.chunks.length}/{chunkResult.total} chunks
        </Badge>
      </div>
      {chunkResult.chunks.map((chunk) => (
        <div className="rounded-lg bg-muted/45 px-3 py-2" key={chunk.id}>
          <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            <span>Chunk {chunk.chunkIndex + 1}</span>
            <span>页码 {formatPageRange(chunk.sourcePageStart, chunk.sourcePageEnd)}</span>
            <span>{chunk.parseQuality}</span>
          </div>
          {chunk.sectionTitle ? <p className="mt-2 truncate text-xs font-medium text-foreground">{chunk.sectionTitle}</p> : null}
          <p className="mt-2 line-clamp-4 text-xs leading-5 text-foreground">{chunk.chunkText}</p>
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/50 p-10">
      <FileText aria-hidden="true" className="h-8 w-8 text-primary" />
      <p className="mt-4 text-sm font-medium text-foreground">还没有上传资料</p>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        上传 PDF 后会自动生成可追溯分片和向量数据，上传完成后可回到首页提问。
      </p>
    </div>
  );
}

function StatusMessage({ icon, message }: { icon: "success" | "error"; message: string }) {
  const Icon = icon === "success" ? CheckCircle2 : AlertCircle;

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
      <Icon aria-hidden="true" className="h-4 w-4 text-primary" />
      {message}
    </div>
  );
}

function FailureList({ failures }: { failures: PaperUploadFailure[] }) {
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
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

function isPdfPaper(paper: Paper): boolean {
  return paper.fileExtension.toLowerCase() === "pdf";
}

function isJobActive(job: PaperIngestJob | null): boolean {
  return job?.status === "queued" || job?.status === "running";
}

function isJobRunning(job: PaperIngestJob | null): boolean {
  return job?.status === "running";
}

function canRetryPaper(paper: Paper): boolean {
  return isPdfPaper(paper) && paper.latestIngestJob?.status === "failed";
}

/**
 * 将后端上传、解析和 ingest job 状态折叠成前端可读的资料状态。
 * 这里不改变业务状态，只负责把队列阶段映射成用户能理解的标签。
 */
function getPaperStatusInfo(paper: Paper): PaperStatusInfo {
  const job = paper.latestIngestJob;

  if (job?.status === "queued") {
    return { key: "pending", label: "队列中", badgeVariant: "outline" };
  }
  if (job?.status === "running") {
    return { key: "processing", label: stageLabel(job.stage), badgeVariant: "muted" };
  }
  if (job?.status === "failed") {
    return {
      key: "failed",
      label: "处理失败",
      badgeVariant: "muted",
      message: job.errorMessage ?? paper.parseErrorMessage ?? "资料处理失败，请重试。",
    };
  }
  if (!isPdfPaper(paper)) {
    return { key: "archived", label: "已归档", badgeVariant: "outline" };
  }
  if (job?.status === "succeeded" || paper.parseStatus === "parsed") {
    return { key: "ready", label: "可提问", badgeVariant: "default" };
  }

  return { key: "pending", label: "待处理", badgeVariant: "outline" };
}

function stageLabel(stage: PaperIngestJob["stage"]): string {
  const labels: Record<PaperIngestJob["stage"], string> = {
    queued: "队列中",
    parsing: "解析中",
    chunking: "切分中",
    embedding: "向量入库中",
    completed: "可提问",
  };

  return labels[stage] ?? stage;
}

function formatAuthors(authors: string[] | null): string {
  if (!authors || authors.length === 0) {
    return "未知";
  }

  return authors.join("，");
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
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
