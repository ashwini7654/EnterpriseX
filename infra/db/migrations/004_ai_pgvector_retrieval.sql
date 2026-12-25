-- 004_ai_pgvector_retrieval.sql
-- pgvector retrieval layer with strict tenant, role, soft-delete, and revocation isolation

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS ai_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_type VARCHAR(48) NOT NULL,
  source_id VARCHAR(128) NOT NULL,
  source_ref VARCHAR(128) NOT NULL,
  title VARCHAR(255) NOT NULL,
  allowed_roles TEXT[] NOT NULL DEFAULT ARRAY['ERP Administrator']::TEXT[],
  access_scope VARCHAR(48) NOT NULL DEFAULT 'tenant_restricted',
  embedding_version VARCHAR(32) NOT NULL DEFAULT 'v1',
  content_hash CHAR(64) NOT NULL,
  retention_until TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, source_type, source_id)
);

CREATE TABLE IF NOT EXISTS ai_document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES ai_documents(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  content TEXT NOT NULL,
  allowed_roles TEXT[] NOT NULL DEFAULT ARRAY['ERP Administrator']::TEXT[],
  access_scope VARCHAR(48) NOT NULL DEFAULT 'tenant_restricted',
  source_type VARCHAR(48) NOT NULL,
  source_id VARCHAR(128) NOT NULL,
  source_ref VARCHAR(128) NOT NULL,
  embedding_version VARCHAR(32) NOT NULL DEFAULT 'v1',
  content_hash CHAR(64) NOT NULL,
  embedding vector(1536) NOT NULL,
  retention_until TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, chunk_index)
);

-- Fast HNSW cosine similarity index for pgvector
CREATE INDEX IF NOT EXISTS idx_ai_chunks_embedding_hnsw
  ON ai_document_chunks USING hnsw (embedding vector_cosine_ops);

-- GIN index for fast role-based array overlap filtering (allowed_roles && ARRAY[...])
CREATE INDEX IF NOT EXISTS idx_ai_chunks_allowed_roles_gin
  ON ai_document_chunks USING gin (allowed_roles);

-- Composite metadata index for tenant + active/non-revoked filtering
CREATE INDEX IF NOT EXISTS idx_ai_chunks_tenant_active
  ON ai_document_chunks (tenant_id, source_type)
  WHERE deleted_at IS NULL AND revoked_at IS NULL;
