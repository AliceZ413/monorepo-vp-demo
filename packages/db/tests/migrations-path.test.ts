import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { expect, test } from "vite-plus/test";

import { resolveMigrationsFolder } from "../src/migrations-path.ts";

test("resolveMigrationsFolder finds drizzle under the working directory", () => {
  const cwd = mkdtempSync(join(tmpdir(), "small-fantasy-migrate-"));
  const drizzleDir = join(cwd, "drizzle");
  mkdirSync(drizzleDir);

  expect(resolveMigrationsFolder(cwd)).toBe(drizzleDir);
});
