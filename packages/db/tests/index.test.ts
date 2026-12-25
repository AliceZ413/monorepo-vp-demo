import { getTableName } from "drizzle-orm";
import { afterEach, expect, test } from "vite-plus/test";

import { createDb, getDatabaseUrl, notes } from "../src/index.ts";

const originalDatabaseUrl = process.env.DATABASE_URL;

afterEach(() => {
  if (originalDatabaseUrl === undefined) {
    delete process.env.DATABASE_URL;
    return;
  }
  process.env.DATABASE_URL = originalDatabaseUrl;
});

test("notes table is named notes", () => {
  expect(getTableName(notes)).toBe("notes");
});

test("getDatabaseUrl throws when DATABASE_URL is missing", () => {
  delete process.env.DATABASE_URL;
  expect(() => getDatabaseUrl()).toThrow("DATABASE_URL is not configured");
});

test("createDb throws when DATABASE_URL is missing", () => {
  delete process.env.DATABASE_URL;
  expect(() => createDb()).toThrow("DATABASE_URL is not configured");
});
