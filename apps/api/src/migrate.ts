import "./load-env.ts";

import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { createDb, resolveMigrationsFolder } from "@repo/db";
import { migrate } from "drizzle-orm/mysql2/migrator";

const bundledMigrations = resolve(import.meta.dirname, "drizzle");
const migrationsFolder =
  !process.env.MIGRATIONS_DIR && existsSync(bundledMigrations)
    ? bundledMigrations
    : resolveMigrationsFolder();

const db = createDb();
await migrate(db, { migrationsFolder });

const client = db.$client;
if ("end" in client && typeof client.end === "function") {
  await client.end();
}

process.stdout.write("migrations applied\n");
