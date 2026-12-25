import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, expect, test } from "vite-plus/test";

import { loadEnv } from "../src/index.ts";

const originalCwd = process.cwd();
const originalNodeEnv = process.env.NODE_ENV;
const originalMarker = process.env.SMALL_FANTASY_ENV_MARKER;
const originalParentOnly = process.env.SMALL_FANTASY_ENV_PARENT_ONLY;

afterEach(() => {
  process.chdir(originalCwd);

  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = originalNodeEnv;
  }

  if (originalMarker === undefined) {
    delete process.env.SMALL_FANTASY_ENV_MARKER;
  } else {
    process.env.SMALL_FANTASY_ENV_MARKER = originalMarker;
  }

  if (originalParentOnly === undefined) {
    delete process.env.SMALL_FANTASY_ENV_PARENT_ONLY;
  } else {
    process.env.SMALL_FANTASY_ENV_PARENT_ONLY = originalParentOnly;
  }
});

test("loadEnv reads the .env file in development", () => {
  const cwd = mkdtempSync(join(tmpdir(), "small-fantasy-env-"));
  writeFileSync(join(cwd, ".env"), "SMALL_FANTASY_ENV_MARKER=from-file\n");
  process.chdir(cwd);
  process.env.NODE_ENV = "development";
  delete process.env.SMALL_FANTASY_ENV_MARKER;

  loadEnv();

  expect(process.env.SMALL_FANTASY_ENV_MARKER).toBe("from-file");
});

test("loadEnv reads a parent .env file in development", () => {
  const root = mkdtempSync(join(tmpdir(), "small-fantasy-env-root-"));
  const nested = join(root, "apps", "api");
  mkdirSync(nested, { recursive: true });
  writeFileSync(join(root, ".env"), "SMALL_FANTASY_ENV_MARKER=from-parent\n");
  process.chdir(nested);
  process.env.NODE_ENV = "development";
  delete process.env.SMALL_FANTASY_ENV_MARKER;

  loadEnv();

  expect(process.env.SMALL_FANTASY_ENV_MARKER).toBe("from-parent");
});

test("loadEnv uses the nearest .env file in development", () => {
  const root = mkdtempSync(join(tmpdir(), "small-fantasy-env-nearest-"));
  const nested = join(root, "apps", "api");
  mkdirSync(nested, { recursive: true });
  writeFileSync(join(root, ".env"), "SMALL_FANTASY_ENV_PARENT_ONLY=from-parent\n");
  writeFileSync(join(nested, ".env"), "SMALL_FANTASY_ENV_MARKER=from-nearest\n");
  process.chdir(nested);
  process.env.NODE_ENV = "development";
  delete process.env.SMALL_FANTASY_ENV_MARKER;
  delete process.env.SMALL_FANTASY_ENV_PARENT_ONLY;

  loadEnv();

  expect(process.env.SMALL_FANTASY_ENV_MARKER).toBe("from-nearest");
  expect(process.env.SMALL_FANTASY_ENV_PARENT_ONLY).toBeUndefined();
});

test("loadEnv skips .env files in production", () => {
  const cwd = mkdtempSync(join(tmpdir(), "small-fantasy-env-prod-"));
  writeFileSync(join(cwd, ".env"), "SMALL_FANTASY_ENV_MARKER=from-file\n");
  process.chdir(cwd);
  process.env.NODE_ENV = "production";
  delete process.env.SMALL_FANTASY_ENV_MARKER;

  loadEnv();

  expect(process.env.SMALL_FANTASY_ENV_MARKER).toBeUndefined();
});
