import { randomUUID } from "crypto";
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

class UserRepository {
  private memoryUsersByEmail = new Map<string, UserRecord>();
  private memoryUsersById = new Map<string, UserRecord>();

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
      const pool = dbManager.getPool();
      const id = randomUUID();
      try {
        // Ensure default organization exists if inserting into a fresh DB
        await pool.query(
          `INSERT INTO organizations (id, code, name, base_currency)
           VALUES ($1, 'ENTX-HQ', 'EnterpriseX Global', 'USD')
           ON CONFLICT (id) DO NOTHING`,
          [orgId]
        );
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
      const pool = dbManager.getPool();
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
    }

    return this.memoryUsersByEmail.get(normalizedEmail) ?? null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    if (dbManager.isConfigured()) {
      const pool = dbManager.getPool();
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
    }

    return this.memoryUsersById.get(id) ?? null;
  }

  clearMemoryStore(): void {
    this.memoryUsersByEmail.clear();
    this.memoryUsersById.clear();
  }
}

export const userRepository = new UserRepository();
