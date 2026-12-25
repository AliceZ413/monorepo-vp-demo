import { createDb, notes } from "@repo/db";
import type { Database } from "@repo/db";
import { desc } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";

export type CreateNoteInput = {
  title?: unknown;
  content?: unknown;
};

function readCreateNoteInput(value: unknown): CreateNoteInput | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  return {
    title: "title" in value ? value.title : undefined,
    content: "content" in value ? value.content : undefined,
  };
}

export function parseCreateNoteInput(
  body: CreateNoteInput,
): { ok: true; title: string; content: string | null } | { ok: false; error: string } {
  if (typeof body.title !== "string" || body.title.trim() === "") {
    return { ok: false, error: "title is required" };
  }

  if (body.content !== undefined && body.content !== null && typeof body.content !== "string") {
    return { ok: false, error: "content must be a string" };
  }

  return {
    ok: true,
    title: body.title.trim(),
    content: typeof body.content === "string" ? body.content : null,
  };
}

function corsOrigins(): Array<string> {
  const configured = process.env.CORS_ORIGINS;
  if (configured) {
    return configured
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0);
  }

  return [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
  ];
}

export function createApp(database?: Database) {
  const app = new Hono();
  let cachedDb = database;

  const getDb = () => {
    cachedDb ??= createDb();
    return cachedDb;
  };

  app.use(
    "*",
    cors({
      origin: corsOrigins(),
    }),
  );

  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: error.message }, 500);
  });

  app.get("/health", (c) => c.json({ ok: true }));

  app.get("/api/notes", async (c) => {
    const rows = await getDb().select().from(notes).orderBy(desc(notes.createdAt), desc(notes.id));
    return c.json(rows);
  });

  app.post("/api/notes", async (c) => {
    const body = readCreateNoteInput(await c.req.json().catch(() => null));
    if (!body) {
      return c.json({ error: "invalid JSON body" }, 400);
    }

    const parsed = parseCreateNoteInput(body);
    if (!parsed.ok) {
      return c.json({ error: parsed.error }, 400);
    }

    const db = getDb();
    await db.insert(notes).values({
      title: parsed.title,
      content: parsed.content,
    });

    const [created] = await db.select().from(notes).orderBy(desc(notes.id)).limit(1);
    if (!created) {
      return c.json({ error: "failed to create note" }, 500);
    }
    return c.json(created, 201);
  });

  return app;
}

export const app = createApp();
export type AppType = typeof app;
