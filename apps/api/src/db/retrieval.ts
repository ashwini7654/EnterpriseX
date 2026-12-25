import { createHash } from "crypto";

export const DEFAULT_EMBEDDING_DIM = 1536;

export interface EmbeddingProvider {
  readonly version: string;
  embed(text: string): Promise<number[]>;
}

/**
 * Deterministic mock embedding generator for unit tests and offline dev.
 * Produces normalized 1536-dim vectors from SHA-256 character hashing.
 */
export class DeterministicMockEmbeddingProvider implements EmbeddingProvider {
  public readonly version = "v1-mock";

  constructor(private readonly dimension: number = DEFAULT_EMBEDDING_DIM) {}

  async embed(text: string): Promise<number[]> {
    const vec = new Array<number>(this.dimension).fill(0);
    const normalized = text.toLowerCase().trim();
    for (let i = 0; i < normalized.length; i++) {
      const code = normalized.charCodeAt(i);
      const idx = (code * (i + 1) + i * 31) % this.dimension;
      vec[idx] += 1;
    }
    const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
    return vec.map((v) => v / norm);
  }
}

export interface AiDocumentInput {
  tenantId: string;
  sourceType: string;
  sourceId: string;
  sourceRef: string;
  title: string;
  content: string;
  allowedRoles: string[];
  accessScope?: string;
  retentionUntil?: string | null;
}

export interface AiChunkRecord {
  id: string;
  documentId: string;
  tenantId: string;
  chunkIndex: number;
  content: string;
  allowedRoles: string[];
  accessScope: string;
  sourceType: string;
  sourceId: string;
  sourceRef: string;
  embeddingVersion: string;
  contentHash: string;
  embedding: number[];
  retentionUntil: string | null;
  deletedAt: string | null;
  revokedAt: string | null;
}

export interface SearchQuery {
  tenantId: string;
  role: string;
  query: string;
  topK?: number;
}

export interface SearchResult {
  chunk: AiChunkRecord;
  score: number;
}

export function computeContentHash(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export function chunkText(text: string, maxChars = 400): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    chunks.push(clean.slice(start, start + maxChars));
    start += maxChars;
  }
  return chunks;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Tenant- and role-isolated pgvector retrieval store.
 * Mirrors the exact SQL predicates in `004_ai_pgvector_retrieval.sql`:
 *   WHERE tenant_id = $1
 *     AND allowed_roles && ARRAY[$2]::text[]
 *     AND deleted_at IS NULL
 *     AND revoked_at IS NULL
 */
export class PgVectorRetrievalService {
  private documents = new Map<string, { id: string; contentHash: string }>();
  private chunks: AiChunkRecord[] = [];

  constructor(
    private readonly embedder: EmbeddingProvider = new DeterministicMockEmbeddingProvider()
  ) {}

  async upsertDocument(input: AiDocumentInput): Promise<{ reindexed: boolean; chunkCount: number }> {
    const docKey = `${input.tenantId}::${input.sourceType}::${input.sourceId}`;
    const contentHash = computeContentHash(input.content);
    const existing = this.documents.get(docKey);

    if (existing && existing.contentHash === contentHash) {
      const count = this.chunks.filter((c) => c.documentId === existing.id).length;
      return { reindexed: false, chunkCount: count };
    }

    const documentId = existing?.id ?? `doc-${this.documents.size + 1}`;
    this.documents.set(docKey, { id: documentId, contentHash });

    // Remove stale chunks before inserting updated chunks
    this.chunks = this.chunks.filter((c) => c.documentId !== documentId);

    const textChunks = chunkText(input.content);
    for (let i = 0; i < textChunks.length; i++) {
      const embedding = await this.embedder.embed(textChunks[i]);
      this.chunks.push({
        id: `${documentId}-chunk-${i}`,
        documentId,
        tenantId: input.tenantId,
        chunkIndex: i,
        content: textChunks[i],
        allowedRoles: [...input.allowedRoles],
        accessScope: input.accessScope ?? "tenant_restricted",
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        sourceRef: input.sourceRef,
        embeddingVersion: this.embedder.version,
        contentHash,
        embedding,
        retentionUntil: input.retentionUntil ?? null,
        deletedAt: null,
        revokedAt: null,
      });
    }

    return { reindexed: true, chunkCount: textChunks.length };
  }

  softDeleteDocument(tenantId: string, sourceType: string, sourceId: string): void {
    const now = new Date().toISOString();
    this.chunks = this.chunks.map((c) =>
      c.tenantId === tenantId && c.sourceType === sourceType && c.sourceId === sourceId
        ? { ...c, deletedAt: now }
        : c
    );
  }

  revokeDocument(tenantId: string, sourceType: string, sourceId: string): void {
    const now = new Date().toISOString();
    this.chunks = this.chunks.map((c) =>
      c.tenantId === tenantId && c.sourceType === sourceType && c.sourceId === sourceId
        ? { ...c, revokedAt: now }
        : c
    );
  }

  async search(params: SearchQuery): Promise<SearchResult[]> {
    if (!params.tenantId || !params.role) {
      throw new Error("Both tenantId and role are mandatory for AI retrieval.");
    }

    const queryVec = await this.embedder.embed(params.query);
    const now = Date.now();
    const topK = params.topK ?? 5;

    const authorized = this.chunks.filter((chunk) => {
      if (chunk.tenantId !== params.tenantId) return false;
      if (!chunk.allowedRoles.includes(params.role)) return false;
      if (chunk.deletedAt !== null) return false;
      if (chunk.revokedAt !== null) return false;
      if (chunk.retentionUntil && new Date(chunk.retentionUntil).getTime() < now) {
        return false;
      }
      return true;
    });

    return authorized
      .map((chunk) => ({
        chunk,
        score: cosineSimilarity(queryVec, chunk.embedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
