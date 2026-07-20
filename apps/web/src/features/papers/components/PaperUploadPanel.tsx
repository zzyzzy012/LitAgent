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
import {
  buildPaperChunks,
  deletePaper,
  getPaperChunks,
  listPapers,
  parsePaper,
  uploadPapers,
} from "../services/paperService";
import { buildPaperEmbeddings } from "../services/retrievalService";
import type { Paper, PaperChunkListResponse, PaperUploadFailure } from "../types/paper";

const acceptedExtensions = [".pdf", ".doc", ".docx", ".txt", ".md", ".csv", ".xls", ".xlsx"];
type ProcessStatus = "idle" | "processing" | "ready" | "failed" | "skipped";
type StatusFilter = "all" | "processing" | "ready" | "failed" | "pending" | "archived";
type TypeFilter = "all" | "pdf" | "other";

type ProcessingState = {
  status: ProcessStatus;
  step: string;
  message?: string;
};

type PaperStatusInfo = {
  key: Exclude<StatusFilter, "all">;
  label: string;
  badgeVariant: "default" | "muted" | "outline";
};

export function PaperUploadPanel() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState<PaperUploadFailure[]>([]);
  const [processingByPaperId, setProcessingByPaperId] = useState<Record<string, ProcessingState>>({});
  const [chunkResults, setChunkResults] = useState<Record<string, PaperChunkListResponse>>({});
  const [deletingPaperIds, setDeletingPaperIds] = useState<Set<string>>(() => new Set());
  const [selectedPaperIds, setSelectedPaperIds] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [yearFilter, setYearFilter] = useState("all");
  const acceptValue = useMemo(() => acceptedExtensions.join(","), []);

  useEffect(() => {
    void refreshPapers();
  }, []);

  const yearOptions = useMemo(() => {
    const years = papers
      .map((paper) => paper.publishedYear)
      .filter((year): year is number => typeof year === "number")
      .sort((left, right) => right - left);

    return Array.from(new Set(years));
  }, [papers]);

  const filteredPapers = useMemo(() => {
    return papers.filter((paper) => {
      const statusInfo = getPaperStatusInfo(paper, processingByPaperId[paper.id]);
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
  }, [papers, processingByPaperId, searchQuery, statusFilter, typeFilter, yearFilter]);

  const selectablePapers = useMemo(
    () => filteredPapers.filter((paper) => !isPaperProcessing(processingByPaperId[paper.id])),
    [filteredPapers, processingByPaperId],
  );

  const selectedPapers = useMemo(
    () => papers.filter((paper) => selectedPaperIds.has(paper.id)),
    [papers, selectedPaperIds],
  );

  const selectedFailedPapers = selectedPapers.filter((paper) => canRetryPaper(paper, processingByPaperId[paper.id]));
  const allFailedPapers = papers.filter((paper) => canRetryPaper(paper, processingByPaperId[paper.id]));
  const allVisibleSelected =
    selectablePapers.length > 0 && selectablePapers.every((paper) => selectedPaperIds.has(paper.id));

  async function refreshPapers() {
    setIsLoading(true);
    setError(null);

    try {
      setPapers(await listPapers());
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
      setFailures(result.failures);
      setPapers((currentPapers) => [...result.papers, ...currentPapers]);
      setMessage(
        result.failures.length > 0
          ? `上传完成 ${result.papers.length} 个，失败 ${result.failures.length} 个`
          : `已上传 ${result.papers.length} 个文件，正在自动处理 PDF`,
      );

      await Promise.all(result.papers.map((paper) => processPaper(paper)));
      await refreshPapers();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "资料上传失败");
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }

  async function processPaper(paper: Paper) {
    if (!isPdfPaper(paper)) {
      updateProcessingState(paper.id, {
        status: "skipped",
        step: "已归档",
        message: "当前阶段仅 PDF 会自动解析和入库，其他格式先作为资料文件保存。",
      });
      return;
    }

    updateProcessingState(paper.id, { status: "processing", step: "解析 PDF" });

    try {
      const parseResult = await parsePaper(paper.id);
      setPapers((currentPapers) => replacePaper(currentPapers, parseResult.paper));

      updateProcessingState(paper.id, { status: "processing", step: "切分片段" });
      const chunkResult = await buildPaperChunks(paper.id);
      setPapers((currentPapers) => replacePaper(currentPapers, chunkResult.paper));

      updateProcessingState(paper.id, { status: "processing", step: "向量入库" });
      await buildPaperEmbeddings(paper.id, { configId: null });

      updateProcessingState(paper.id, {
        status: "ready",
        step: "可提问",
        message: "已完成解析、切分和向量入库。",
      });
    } catch (processError) {
      updateProcessingState(paper.id, {
        status: "failed",
        step: "处理失败",
        message: processError instanceof Error ? processError.message : "资料自动处理失败",
      });
      await refreshPapers();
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
      setError(chunkError instanceof Error ? chunkError.message : "资料分片加载失败");
    }
  }

  async function handleRetryPapers(papersToRetry: Paper[]) {
    const retryablePapers = papersToRetry.filter((paper) => canRetryPaper(paper, processingByPaperId[paper.id]));
    if (retryablePapers.length === 0) {
      return;
    }

    setMessage(`正在重试 ${retryablePapers.length} 个失败文件`);
    setError(null);
    await Promise.all(retryablePapers.map((paper) => processPaper(paper)));
    await refreshPapers();
    setMessage(`已完成 ${retryablePapers.length} 个文件的重试处理`);
  }

  async function handleDeletePapers(papersToDelete: Paper[]) {
    const deletablePapers = papersToDelete.filter((paper) => !isPaperProcessing(processingByPaperId[paper.id]));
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
      await refreshPapers();
    } finally {
      setDeletingPaperIds((currentIds) => {
        const nextIds = new Set(currentIds);
        deletablePapers.forEach((paper) => nextIds.delete(paper.id));
        return nextIds;
      });
    }
  }

  function updateProcessingState(paperId: string, state: ProcessingState) {
    setProcessingByPaperId((currentStates) => ({
      ...currentStates,
      [paperId]: state,
    }));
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
          <Badge variant="muted">Papers</Badge>
          <h1 className="mt-4 text-3xl font-semibold tracking-normal text-foreground sm:text-5xl">资料库</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
            这里专门管理上传资料。PDF 上传后会自动解析、切分并写入向量库，完成后即可回到首页向资料库提问。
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
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Import</p>
            <h2 className="mt-2 text-xl font-semibold text-foreground">批量上传资料</h2>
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
              {isUploading ? "正在上传并处理..." : "选择或批量拖入文件"}
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              单个文件最大 50 MB。PDF 会自动完成解析、切分和向量入库；Word、TXT、表格类文件先归档管理。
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
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Archive</p>
              <h2 className="mt-2 text-xl font-semibold text-foreground">资料文件</h2>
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
                        processingState={processingByPaperId[paper.id]}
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
  processingState?: ProcessingState;
};

function PaperTableRow({
  chunkResult,
  isDeleting,
  isSelected,
  onDelete,
  onLoadChunks,
  onRetry,
  onToggleSelected,
  paper,
  processingState,
}: PaperTableRowProps) {
  const isProcessing = isPaperProcessing(processingState);
  const isRetryable = canRetryPaper(paper, processingState);
  const canViewChunks = paper.chunkCount > 0;
  const statusInfo = getPaperStatusInfo(paper, processingState);
  const displayTitle = paper.title || paper.originalFilename;

  return (
    <>
      <tr className="align-top transition hover:bg-muted/30">
        <td className="px-4 py-4">
          <input
            aria-label={`选择 ${paper.originalFilename}`}
            checked={isSelected}
            disabled={isProcessing}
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
              {processingState?.message || paper.parseErrorMessage ? (
                <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                  {processingState?.message ?? `${paper.parseErrorCode} / ${paper.parseErrorMessage}`}
                </p>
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
              aria-label="查看分片"
              disabled={!canViewChunks || isProcessing}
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
              disabled={isDeleting || isProcessing}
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

function replacePaper(papers: Paper[], nextPaper: Paper): Paper[] {
  return papers.map((paper) => (paper.id === nextPaper.id ? nextPaper : paper));
}

function isPdfPaper(paper: Paper): boolean {
  return paper.fileExtension.toLowerCase() === "pdf";
}

function isPaperProcessing(processingState?: ProcessingState): boolean {
  return processingState?.status === "processing";
}

function canRetryPaper(paper: Paper, processingState?: ProcessingState): boolean {
  return (
    isPdfPaper(paper) &&
    !isPaperProcessing(processingState) &&
    (processingState?.status === "failed" || paper.parseStatus === "parse_failed")
  );
}

function getPaperStatusInfo(paper: Paper, processingState?: ProcessingState): PaperStatusInfo {
  if (processingState?.status === "processing") {
    return { key: "processing", label: processingState.step, badgeVariant: "muted" };
  }

  if (processingState?.status === "failed" || paper.parseStatus === "parse_failed") {
    return { key: "failed", label: "处理失败", badgeVariant: "muted" };
  }

  if (!isPdfPaper(paper) || processingState?.status === "skipped") {
    return { key: "archived", label: "已归档", badgeVariant: "outline" };
  }

  if (processingState?.status === "ready" || paper.parseStatus === "parsed") {
    return { key: "ready", label: "可提问", badgeVariant: "default" };
  }

  if (paper.parseStatus === "parsing") {
    return { key: "processing", label: "解析中", badgeVariant: "muted" };
  }

  return { key: "pending", label: "待处理", badgeVariant: "outline" };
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
