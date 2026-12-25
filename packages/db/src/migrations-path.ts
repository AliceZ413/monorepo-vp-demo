import { existsSync } from "node:fs";
import { resolve } from "node:path";

export function resolveMigrationsFolder(cwd = process.cwd()): string {
  const candidates = [
    process.env.MIGRATIONS_DIR,
    resolve(cwd, "drizzle"),
    resolve(cwd, "packages/db/drizzle"),
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error("migrations folder not found");
}
