import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";
import { env } from "../config/env";

export const DEFAULT_ORG_ID = "11111111-1111-1111-1111-111111111111";

export interface DbClient {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
  release?: () => void;
}

class DatabasePoolManager {
  private pool: Pool | null = null;

  isConfigured(): boolean {
    return Boolean(env.DATABASE_URL && env.DATABASE_URL.trim().length > 0);
  }

  getPool(): Pool {
    if (!this.isConfigured()) {
      throw new Error(
        "DATABASE_URL is not configured. Running in mock-safe / in-memory mode."
      );
    }
    if (!this.pool) {
      const needsSsl =
        env.DATABASE_URL.includes("rds.amazonaws.com") ||
        env.DATABASE_URL.includes("sslmode=require") ||
        env.DATABASE_URL.includes("ssl=true");
      this.pool = new Pool({
        connectionString: env.DATABASE_URL,
        ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      });
    }
    return this.pool;
  }

  async connect(): Promise<PoolClient> {
    return this.getPool().connect();
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }

  /**
   * Acquires a pooled client, runs `fn` inside BEGIN/COMMIT/ROLLBACK, and releases it.
   */
  async withTransaction<T>(fn: (tx: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
}

export const dbManager = new DatabasePoolManager();
