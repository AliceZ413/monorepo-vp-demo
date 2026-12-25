import { expect, test, vi } from "vite-plus/test";

import { createNote, fetchHealth, fetchNotes } from "../src/api.ts";

test("fetchHealth requests /health", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(fetchHealth()).resolves.toEqual({ ok: true });
  expect(fetchMock).toHaveBeenCalledWith("/health");
});

test("fetchNotes requests /api/notes", async () => {
  const notes = [{ id: 1, title: "Quest", content: null, createdAt: "2026-12-25T00:00:00.000Z" }];
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(JSON.stringify(notes), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(fetchNotes()).resolves.toEqual(notes);
  expect(fetchMock).toHaveBeenCalledWith("/api/notes");
});

test("createNote posts JSON to /api/notes", async () => {
  const created = { id: 2, title: "Map", content: "north", createdAt: "2026-12-25T00:00:00.000Z" };
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(JSON.stringify(created), { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(createNote({ title: "Map", content: "north" })).resolves.toEqual(created);
  expect(fetchMock).toHaveBeenCalledWith("/api/notes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Map", content: "north" }),
  });
});
