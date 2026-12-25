import "./load-env.ts";

import { createDb, resolveMigrationsFolder } from "@repo/db";
import { migrate } from "drizzle-orm/mysql2/migrator";

const db = createDb();
await migrate(db, { migrationsFolder: resolveMigrationsFolder() });

const client = db.$client;
if ("end" in client && typeof client.end === "function") {
  await client.end();
}

process.stdout.write("migrations applied\n");
