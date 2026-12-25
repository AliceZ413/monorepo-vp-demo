import { describe, expect, test } from "vite-plus/test";

import { createApp, parseCreateNoteInput } from "../src/app.ts";

describe("parseCreateNoteInput", () => {
  test("rejects a missing title", () => {
    expect(parseCreateNoteInput({})).toEqual({ ok: false, error: "title is required" });
  });

  test("accepts a trimmed title", () => {
    expect(parseCreateNoteInput({ title: "  Quest  ", content: "Find the relic" })).toEqual({
      ok: true,
      title: "Quest",
      content: "Find the relic",
    });
  });
});

describe("api routes", () => {
  const app = createApp();

  test("GET /health returns ok", async () => {
    const response = await app.request("/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  test("POST /api/notes rejects a missing title", async () => {
    const response = await app.request("/api/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: "no title" }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "title is required" });
  });

  test("POST /api/notes rejects invalid JSON", async () => {
    const response = await app.request("/api/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid JSON body" });
  });
});
