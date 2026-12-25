import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";
import { env } from "../config/env";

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
      this.pool = new Pool({
        connectionString: env.DATABASE_URL,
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
}

export const dbManager = new DatabasePoolManager();
