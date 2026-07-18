"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { FileText, RefreshCw, Upload } from "lucide-react";
import { listPapers, uploadPapers } from "../services/paperService";
import type { Paper, PaperUploadFailure } from "../types/paper";

const acceptedExtensions = [".pdf", ".doc", ".docx", ".txt", ".md", ".csv", ".xls", ".xlsx"];

export function PaperUploadPanel() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState<PaperUploadFailure[]>([]);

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
          ? `已上传 ${result.papers.length} 个文件，${result.failures.length} 个文件失败`
          : `已上传 ${result.papers.length} 个文件`,
      );
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "资料上传失败");
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }

  return (
    <section className="flex flex-col gap-8 text-black">
      <div className="grid gap-8 border-b border-black pb-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-neutral-500">Library</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal text-black">資料庫</h1>
          </div>
          <p className="max-w-2xl text-sm leading-7 text-neutral-600">
            批量上传论文、课程资料、表格和笔记。这里只保存原始文件与元信息，解析、检索和引用追踪会在后续流程中进行。
          </p>
          <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">
            PDF / Word / TXT / Markdown / CSV / Excel · 50 MB each
          </p>
        </div>

        <div className="flex gap-2">
          <input
            accept={acceptValue}
            className="hidden"
            multiple
            onChange={handleFileChange}
            ref={fileInputRef}
            type="file"
          />
          <button
            className="inline-flex h-10 items-center gap-2 rounded-none bg-black px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            type="button"
          >
            <Upload aria-hidden="true" className="h-4 w-4" />
            {isUploading ? "上传中" : "批量上传"}
          </button>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-none border border-black bg-white px-3 text-sm font-medium text-black disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isLoading || isUploading}
            onClick={() => void refreshPapers()}
            type="button"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            刷新
          </button>
        </div>
      </div>

      {message ? (
        <p className="border border-black bg-white px-4 py-3 text-sm text-black">
          {message}
        </p>
      ) : null}

      {error ? (
        <p className="border border-black bg-white px-4 py-3 text-sm text-black">
          {error}
        </p>
      ) : null}

      {failures.length > 0 ? (
        <div className="border border-black bg-white">
          {failures.map((failure) => (
            <div className="border-b border-neutral-200 px-4 py-3 last:border-b-0" key={failure.filename}>
              <p className="text-sm font-medium text-black">{failure.filename}</p>
              <p className="mt-1 text-xs text-neutral-600">
                {failure.code} · {failure.message}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-0 border-t border-black">
        {isLoading ? (
          <p className="border-b border-black py-5 text-sm text-neutral-600">正在加载资料列表...</p>
        ) : null}

        {!isLoading && papers.length === 0 ? (
          <div className="border-b border-black bg-white px-1 py-16">
            <p className="text-sm font-medium text-black">还没有上传资料</p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-600">
              先选择一组 PDF 或常见资料文件。上传成功后，这里会显示文件名、类型、大小和来源标识。
            </p>
          </div>
        ) : null}

        {papers.map((paper) => (
          <article
            className="grid gap-4 border-b border-black bg-white py-5 sm:grid-cols-[1fr_auto]"
            key={paper.id}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <FileText aria-hidden="true" className="h-4 w-4 flex-none text-black" />
                <h2 className="truncate text-sm font-semibold text-black">
                  {paper.originalFilename}
                </h2>
              </div>
              <p className="mt-2 text-xs uppercase tracking-[0.16em] text-neutral-500">
                {paper.fileExtension.toUpperCase()} · {formatBytes(paper.sizeBytes)} ·{" "}
                {paper.mimeType}
              </p>
              <p className="mt-1 truncate text-xs text-neutral-500">
                来源标识：{paper.storageKey}
              </p>
            </div>
            <div className="flex flex-col gap-1 text-left text-xs text-neutral-500 sm:text-right">
              <span className="font-medium uppercase tracking-[0.16em] text-black">
                {paper.uploadStatus}
              </span>
              <span>{formatDate(paper.createdAt)}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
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
