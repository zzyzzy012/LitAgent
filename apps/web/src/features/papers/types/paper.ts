export type Paper = {
  id: string;
  originalFilename: string;
  storedFilename: string;
  storageKey: string;
  mimeType: string;
  fileExtension: string;
  sizeBytes: number;
  sha256: string;
  uploadStatus: string;
  title: string | null;
  authors: string[] | null;
  publishedYear: number | null;
  createdAt: string;
  updatedAt: string;
};

export type PaperListResponse = {
  papers: Paper[];
};

export type PaperUploadFailure = {
  filename: string;
  code: string;
  message: string;
};

export type PaperBatchUploadResponse = {
  papers: Paper[];
  failures: PaperUploadFailure[];
};

export type PaperApiResponse = {
  id: string;
  original_filename: string;
  stored_filename: string;
  storage_key: string;
  mime_type: string;
  file_extension: string;
  size_bytes: number;
  sha256: string;
  upload_status: string;
  title: string | null;
  authors: string[] | null;
  published_year: number | null;
  created_at: string;
  updated_at: string;
};

export type PaperListApiResponse = {
  papers: PaperApiResponse[];
};

export type PaperUploadFailureApiResponse = {
  filename: string;
  code: string;
  message: string;
};

export type PaperBatchUploadApiResponse = {
  papers: PaperApiResponse[];
  failures: PaperUploadFailureApiResponse[];
};
