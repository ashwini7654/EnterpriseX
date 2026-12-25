import { randomUUID } from "crypto";
import { Pool } from "pg";
import { dbManager } from "../../db/client";
import { AppError } from "../../middleware/errorHandler";
import { SignupRole } from "./rbac";

export interface UserRecord {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: SignupRole;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  role: SignupRole;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    organizationId: user.organizationId,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
  };
}

const DEFAULT_ORG_ID = "11111111-1111-1111-1111-111111111111";

const DB_CONNECTION_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "ETIMEDOUT",
  "ECONNRESET",
  "28P01",
  "3D000",
]);

function isDbConnectionError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code = (err as { code?: string }).code;
  if (code && DB_CONNECTION_ERROR_CODES.has(code)) return true;
  if ("errors" in err && Array.isArray((err as { errors?: unknown[] }).errors)) {
    return (err as { errors: unknown[] }).errors.some(isDbConnectionError);
  }
  return false;
}

async function ensureUsersSchema(pool: Pool): Promise<void> {
  await pool.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS organizations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(160) NOT NULL,
      base_currency CHAR(3) NOT NULL DEFAULT 'USD',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(
    `INSERT INTO organizations (id, code, name, base_currency)
     VALUES ($1, 'ENTX-HQ', 'EnterpriseX Global', 'USD')
     ON CONFLICT (id) DO NOTHING`,
    [DEFAULT_ORG_ID]
  );
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      role_id UUID,
      email VARCHAR(255) NOT NULL UNIQUE,
      full_name VARCHAR(160) NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'viewer',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS role VARCHAR(32) NOT NULL DEFAULT 'viewer';
  `);
  await pool.query(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  `);
}

class UserRepository {
  private memoryUsersByEmail = new Map<string, UserRecord>();
  private memoryUsersById = new Map<string, UserRecord>();
  private schemaEnsured = false;

  private async getReadyPool(): Promise<Pool> {
    const pool = dbManager.getPool();
    if (!this.schemaEnsured) {
      await ensureUsersSchema(pool);
      this.schemaEnsured = true;
    }
    return pool;
  }

  async createUser(input: {
    fullName: string;
    email: string;
    passwordHash: string;
    role: SignupRole;
    organizationId?: string;
  }): Promise<UserRecord> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const orgId = input.organizationId ?? DEFAULT_ORG_ID;

    if (dbManager.isConfigured()) {
      try {
        const pool = await this.getReadyPool();
        const id = randomUUID();
        const result = await pool.query<{
          id: string;
          organization_id: string;
          full_name: string;
          email: string;
          password_hash: string;
          role: SignupRole;
          created_at: Date;
          updated_at: Date;
        }>(
          `INSERT INTO users (id, organization_id, full_name, email, password_hash, role)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, organization_id, full_name, email, password_hash, role, created_at, updated_at`,
          [id, orgId, input.fullName.trim(), normalizedEmail, input.passwordHash, input.role]
        );
        const row = result.rows[0];
        return {
          id: row.id,
          organizationId: row.organization_id,
          fullName: row.full_name,
          email: row.email,
          passwordHash: row.password_hash,
          role: row.role,
          createdAt: row.created_at.toISOString(),
          updatedAt: row.updated_at.toISOString(),
        };
      } catch (err: unknown) {
        if (isDbConnectionError(err)) {
          throw new AppError(
            503,
            "DATABASE_UNAVAILABLE",
            "Database service is currently unavailable. Please try again shortly."
          );
        }
        if (
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: string }).code === "23505"
        ) {
          throw new AppError(
            409,
            "EMAIL_ALREADY_EXISTS",
            "An account with this email already exists."
          );
        }
        throw err;
      }
    }

    if (this.memoryUsersByEmail.has(normalizedEmail)) {
      throw new AppError(
        409,
        "EMAIL_ALREADY_EXISTS",
        "An account with this email already exists."
      );
    }

    const now = new Date().toISOString();
    const record: UserRecord = {
      id: randomUUID(),
      organizationId: orgId,
      fullName: input.fullName.trim(),
      email: normalizedEmail,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: now,
      updatedAt: now,
    };

    this.memoryUsersByEmail.set(normalizedEmail, record);
    this.memoryUsersById.set(record.id, record);
    return record;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalizedEmail = email.trim().toLowerCase();
    if (dbManager.isConfigured()) {
      try {
        const pool = await this.getReadyPool();
        const result = await pool.query<{
          id: string;
          organization_id: string;
          full_name: string;
          email: string;
          password_hash: string;
          role: SignupRole;
          created_at: Date;
          updated_at: Date;
        }>(
          `SELECT id, organization_id, full_name, email, password_hash, role, created_at, updated_at
           FROM users WHERE LOWER(email) = $1 LIMIT 1`,
          [normalizedEmail]
        );
        if (result.rows.length === 0) return null;
        const row = result.rows[0];
        return {
          id: row.id,
          organizationId: row.organization_id,
          fullName: row.full_name,
          email: row.email,
          passwordHash: row.password_hash,
          role: row.role,
          createdAt: row.created_at.toISOString(),
          updatedAt: row.updated_at.toISOString(),
        };
      } catch (err: unknown) {
        if (isDbConnectionError(err)) {
          throw new AppError(
            503,
            "DATABASE_UNAVAILABLE",
            "Database service is currently unavailable. Please try again shortly."
          );
        }
        throw err;
      }
    }

    return this.memoryUsersByEmail.get(normalizedEmail) ?? null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    if (dbManager.isConfigured()) {
      try {
        const pool = await this.getReadyPool();
        const result = await pool.query<{
          id: string;
          organization_id: string;
          full_name: string;
          email: string;
          password_hash: string;
          role: SignupRole;
          created_at: Date;
          updated_at: Date;
        }>(
          `SELECT id, organization_id, full_name, email, password_hash, role, created_at, updated_at
           FROM users WHERE id = $1 LIMIT 1`,
          [id]
        );
        if (result.rows.length === 0) return null;
        const row = result.rows[0];
        return {
          id: row.id,
          organizationId: row.organization_id,
          fullName: row.full_name,
          email: row.email,
          passwordHash: row.password_hash,
          role: row.role,
          createdAt: row.created_at.toISOString(),
          updatedAt: row.updated_at.toISOString(),
        };
      } catch (err: unknown) {
        if (isDbConnectionError(err)) {
          throw new AppError(
            503,
            "DATABASE_UNAVAILABLE",
            "Database service is currently unavailable. Please try again shortly."
          );
        }
        throw err;
      }
    }

    return this.memoryUsersById.get(id) ?? null;
  }

  clearMemoryStore(): void {
    this.memoryUsersByEmail.clear();
    this.memoryUsersById.clear();
  }
}

export const userRepository = new UserRepository();
