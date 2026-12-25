import fs from "fs";
import path from "path";
import { dbManager } from "./client";

export function getMigrationsDir(): string {
  return path.resolve(__dirname, "../../../../infra/db/migrations");
}

export function listMigrationFiles(dir: string = getMigrationsDir()): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b));
}

export async function runMigrations(): Promise<string[]> {
  if (!dbManager.isConfigured()) {
    throw new Error("Cannot run migrations: DATABASE_URL is not configured.");
  }

  const client = await dbManager.connect();
  const appliedNow: string[] = [];

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const existing = await client.query<{ filename: string }>(
      "SELECT filename FROM schema_migrations"
    );
    const appliedSet = new Set(existing.rows.map((r) => r.filename));
    const files = listMigrationFiles();

    for (const file of files) {
      if (appliedSet.has(file)) continue;

      const sql = fs.readFileSync(path.join(getMigrationsDir(), file), "utf-8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1)",
          [file]
        );
        await client.query("COMMIT");
        appliedNow.push(file);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    return appliedNow;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  runMigrations()
    .then((applied) => {
      console.log("Applied migrations:", applied.length ? applied : "None (up to date)");
      return dbManager.close();
    })
    .catch(async (err) => {
      console.error("Migration failed:", err);
      await dbManager.close();
      process.exit(1);
    });
}
