import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";

import { getDatabaseUrl } from "./env.ts";
import { notes } from "./schema.ts";

export function createDb(databaseUrl = getDatabaseUrl()) {
  const pool = createPool(databaseUrl);
  return drizzle({ client: pool, schema: { notes }, mode: "default" });
}

export type Database = ReturnType<typeof createDb>;
