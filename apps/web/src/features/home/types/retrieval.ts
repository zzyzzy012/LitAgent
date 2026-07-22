/** 触发单篇资料向量入库时使用的配置。 */
export type PaperEmbeddingBuildRequest = {
  /** 指定 embedding 配置；为空时后端使用默认配置。 */
  configId?: string | null;
};

/** 向量入库结果概览，不包含真实向量值。 */
export type PaperEmbeddingBuildResponse = {
  paperId: string;
  /** 成功写入向量表的 chunk 数。 */
  embeddedCount: number;
  /** 因空文本等原因跳过的 chunk 数。 */
  skippedCount: number;
  /** 实际用于入库的 embedding 模型和维度。 */
  embeddingModel: string;
  embeddingDimension: number;
  modelProvider: string;
};

export type PaperEmbeddingBuildApiResponse = {
  paper_id: string;
  embedded_count: number;
  skipped_count: number;
  embedding_model: string;
  embedding_dimension: number;
  model_provider: string;
};

/** 对本地资料库执行向量检索的请求。 */
export type RetrievalQueryRequest = {
  query: string;
  /** 限定检索资料；为空时检索全局资料库。 */
  paperIds?: string[] | null;
  /** 最多返回的相关 chunk 数。 */
  topK?: number;
  /** 指定 embedding 配置；为空时使用默认配置。 */
  configId?: string | null;
};

/** 单个检索命中的文献 chunk，保留来源定位字段。 */
export type RetrievedChunk = {
  paperId: string;
  chunkId: string;
  /** chunk 在资料切分结果中的顺序。 */
  chunkIndex: number;
  /** 命中的原文片段。 */
  chunkText: string;
  /** chunk 所属章节和页码范围，用于回答引用复核。 */
  sectionTitle: string | null;
  sourcePageStart: number | null;
  sourcePageEnd: number | null;
  /** PDF 解析质量，低质量片段需要人工回看原文。 */
  parseQuality: string;
  /** 相似度折算分数，只表示检索相关性。 */
  score: number;
  /** 命中向量对应的模型配置。 */
  embeddingModel: string;
  embeddingDimension: number;
  modelProvider: string;
};

/** 本地资料库检索响应。 */
export type RetrievalQueryResponse = {
  query: string;
  results: RetrievedChunk[];
  embeddingModel: string;
  embeddingDimension: number;
  modelProvider: string;
};

/** 后端检索命中原始结构。 */
export type RetrievedChunkApiResponse = {
  paper_id: string;
  chunk_id: string;
  chunk_index: number;
  chunk_text: string;
  section_title: string | null;
  source_page_start: number | null;
  source_page_end: number | null;
  parse_quality: string;
  score: number;
  embedding_model: string;
  embedding_dimension: number;
  model_provider: string;
};

/** 后端检索响应原始结构。 */
export type RetrievalQueryApiResponse = {
  query: string;
  results: RetrievedChunkApiResponse[];
  embedding_model: string;
  embedding_dimension: number;
  model_provider: string;
};
