import { randomUUID } from "crypto";
import { z } from "zod";
import { AppError } from "../../middleware/errorHandler";

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/csv",
  "application/json",
] as const;

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const uploadDocumentSchema = z.object({
  filename: z.string().min(1, "Filename is required").max(200),
  mimeType: z.string().min(3),
  sizeBytes: z.number().int().positive(),
  entityType: z.enum(["purchase_order", "invoice", "goods_receipt"]),
  entityRef: z.string().min(2),
});

export type UploadDocumentInput = z.infer<typeof uploadDocumentSchema>;

export interface StoredDocumentMetadata {
  id: string;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  entityType: string;
  entityRef: string;
  uploadedAt: string;
}

class DocumentStorageAdapter {
  private documents: StoredDocumentMetadata[] = [];

  store(input: UploadDocumentInput): StoredDocumentMetadata {
    if (
      input.filename.includes("..") ||
      input.filename.includes("/") ||
      input.filename.includes("\\")
    ) {
      throw new AppError(
        400,
        "INVALID_STORAGE_KEY",
        "Filename contains disallowed path traversal characters"
      );
    }

    if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(input.mimeType)) {
      throw new AppError(
        400,
        "DISALLOWED_MIME_TYPE",
        `MIME type ${input.mimeType} is not allowed`
      );
    }

    if (input.sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
      throw new AppError(
        400,
        "FILE_TOO_LARGE",
        `Document exceeds maximum allowed size (${MAX_DOCUMENT_SIZE_BYTES} bytes)`
      );
    }

    const safeExt = input.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storageKey = `${input.entityType}/${input.entityRef}/${randomUUID()}-${safeExt}`;

    const record: StoredDocumentMetadata = {
      id: `doc-${Date.now()}`,
      storageKey,
      originalFilename: input.filename,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      entityType: input.entityType,
      entityRef: input.entityRef,
      uploadedAt: new Date().toISOString(),
    };

    this.documents.unshift(record);
    return record;
  }

  list(): StoredDocumentMetadata[] {
    return [...this.documents];
  }
}

export const storageAdapter = new DocumentStorageAdapter();
