import { createHash } from "crypto";
import { dbManager } from "./client";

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
    const contentHash = computeContentHash(input.content);

    if (dbManager.isConfigured()) {
      return dbManager.withTransaction(async (tx) => {
        const existingRes = await tx.query<{ id: string; content_hash: string }>(
          `SELECT id::text, content_hash
           FROM ai_documents
           WHERE tenant_id = $1::uuid AND source_type = $2 AND source_id = $3
           LIMIT 1
           FOR UPDATE`,
          [input.tenantId, input.sourceType, input.sourceId]
        );
        const existing = existingRes.rows[0];
        if (existing && existing.content_hash.trim() === contentHash) {
          const countRes = await tx.query<{ cnt: string }>(
            `SELECT COUNT(*)::text AS cnt FROM ai_document_chunks WHERE document_id = $1::uuid`,
            [existing.id]
          );
          return { reindexed: false, chunkCount: Number(countRes.rows[0]?.cnt ?? 0) };
        }

        const docRes = await tx.query<{ id: string }>(
          `INSERT INTO ai_documents
             (tenant_id, source_type, source_id, source_ref, title, allowed_roles, access_scope, embedding_version, content_hash, retention_until)
           VALUES ($1::uuid, $2, $3, $4, $5, $6::text[], $7, $8, $9, $10::timestamptz)
           ON CONFLICT (tenant_id, source_type, source_id)
           DO UPDATE SET
             source_ref = EXCLUDED.source_ref,
             title = EXCLUDED.title,
             allowed_roles = EXCLUDED.allowed_roles,
             access_scope = EXCLUDED.access_scope,
             embedding_version = EXCLUDED.embedding_version,
             content_hash = EXCLUDED.content_hash,
             retention_until = EXCLUDED.retention_until,
             deleted_at = NULL,
             revoked_at = NULL,
             updated_at = NOW()
           RETURNING id::text`,
          [
            input.tenantId,
            input.sourceType,
            input.sourceId,
            input.sourceRef,
            input.title,
            input.allowedRoles,
            input.accessScope ?? "tenant_restricted",
            this.embedder.version,
            contentHash,
            input.retentionUntil ?? null,
          ]
        );
        const documentId = docRes.rows[0].id;
        await tx.query(`DELETE FROM ai_document_chunks WHERE document_id = $1::uuid`, [documentId]);

        const textChunks = chunkText(input.content);
        for (let i = 0; i < textChunks.length; i++) {
          const embedding = await this.embedder.embed(textChunks[i]);
          const vecLiteral = `[${embedding.join(",")}]`;
          await tx.query(
            `INSERT INTO ai_document_chunks
               (document_id, tenant_id, chunk_index, content, allowed_roles, access_scope, source_type, source_id, source_ref, embedding_version, content_hash, embedding, retention_until)
             VALUES ($1::uuid, $2::uuid, $3, $4, $5::text[], $6, $7, $8, $9, $10, $11, $12::vector, $13::timestamptz)`,
            [
              documentId,
              input.tenantId,
              i,
              textChunks[i],
              input.allowedRoles,
              input.accessScope ?? "tenant_restricted",
              input.sourceType,
              input.sourceId,
              input.sourceRef,
              this.embedder.version,
              contentHash,
              vecLiteral,
              input.retentionUntil ?? null,
            ]
          );
        }
        return { reindexed: true, chunkCount: textChunks.length };
      });
    }

    const docKey = `${input.tenantId}::${input.sourceType}::${input.sourceId}`;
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

  async softDeleteDocument(tenantId: string, sourceType: string, sourceId: string): Promise<void> {
    if (dbManager.isConfigured()) {
      const pool = dbManager.getPool();
      await pool.query(
        `UPDATE ai_documents SET deleted_at = NOW() WHERE tenant_id = $1::uuid AND source_type = $2 AND source_id = $3`,
        [tenantId, sourceType, sourceId]
      );
      await pool.query(
        `UPDATE ai_document_chunks SET deleted_at = NOW() WHERE tenant_id = $1::uuid AND source_type = $2 AND source_id = $3`,
        [tenantId, sourceType, sourceId]
      );
      return;
    }
    const now = new Date().toISOString();
    this.chunks = this.chunks.map((c) =>
      c.tenantId === tenantId && c.sourceType === sourceType && c.sourceId === sourceId
        ? { ...c, deletedAt: now }
        : c
    );
  }

  async revokeDocument(tenantId: string, sourceType: string, sourceId: string): Promise<void> {
    if (dbManager.isConfigured()) {
      const pool = dbManager.getPool();
      await pool.query(
        `UPDATE ai_documents SET revoked_at = NOW() WHERE tenant_id = $1::uuid AND source_type = $2 AND source_id = $3`,
        [tenantId, sourceType, sourceId]
      );
      await pool.query(
        `UPDATE ai_document_chunks SET revoked_at = NOW() WHERE tenant_id = $1::uuid AND source_type = $2 AND source_id = $3`,
        [tenantId, sourceType, sourceId]
      );
      return;
    }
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
    const topK = params.topK ?? 5;

    if (dbManager.isConfigured()) {
      const pool = dbManager.getPool();
      const vecLiteral = `[${queryVec.join(",")}]`;
      const { rows } = await pool.query<{
        id: string;
        document_id: string;
        tenant_id: string;
        chunk_index: number;
        content: string;
        allowed_roles: string[];
        access_scope: string;
        source_type: string;
        source_id: string;
        source_ref: string;
        embedding_version: string;
        content_hash: string;
        retention_until: Date | null;
        deleted_at: Date | null;
        revoked_at: Date | null;
        score: number;
      }>(
        `SELECT id::text, document_id::text, tenant_id::text, chunk_index, content,
                allowed_roles, access_scope, source_type, source_id, source_ref,
                embedding_version, content_hash, retention_until, deleted_at, revoked_at,
                (1 - (embedding <=> $3::vector))::float AS score
         FROM ai_document_chunks
         WHERE tenant_id = $1::uuid
           AND allowed_roles && ARRAY[$2]::text[]
           AND deleted_at IS NULL
           AND revoked_at IS NULL
           AND (retention_until IS NULL OR retention_until >= NOW())
         ORDER BY embedding <=> $3::vector ASC
         LIMIT $4`,
        [params.tenantId, params.role, vecLiteral, topK]
      );
      return rows.map((r) => ({
        chunk: {
          id: r.id,
          documentId: r.document_id,
          tenantId: r.tenant_id,
          chunkIndex: r.chunk_index,
          content: r.content,
          allowedRoles: r.allowed_roles,
          accessScope: r.access_scope,
          sourceType: r.source_type,
          sourceId: r.source_id,
          sourceRef: r.source_ref,
          embeddingVersion: r.embedding_version,
          contentHash: r.content_hash,
          embedding: [],
          retentionUntil: r.retention_until ? new Date(r.retention_until).toISOString() : null,
          deletedAt: r.deleted_at ? new Date(r.deleted_at).toISOString() : null,
          revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : null,
        },
        score: r.score,
      }));
    }

    const now = Date.now();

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
