export type Note = {
  id: number;
  title: string;
  content: string | null;
  createdAt: string;
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

function apiUrl(path: string): string {
  return `${apiBaseUrl}${path}`;
}

function parseHealth(value: unknown): { ok: boolean } | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("ok" in value) ||
    typeof value.ok !== "boolean"
  ) {
    return null;
  }
  return { ok: value.ok };
}

function parseNote(value: unknown): Note | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  if (!("id" in value) || typeof value.id !== "number") {
    return null;
  }
  if (!("title" in value) || typeof value.title !== "string") {
    return null;
  }
  if (!("content" in value) || (typeof value.content !== "string" && value.content !== null)) {
    return null;
  }
  if (!("createdAt" in value) || typeof value.createdAt !== "string") {
    return null;
  }

  return {
    id: value.id,
    title: value.title,
    content: value.content,
    createdAt: value.createdAt,
  };
}

function parseNotes(value: unknown): Array<Note> | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const notes: Array<Note> = [];
  for (const item of value) {
    const note = parseNote(item);
    if (!note) {
      return null;
    }
    notes.push(note);
  }
  return notes;
}

function parseErrorMessage(value: unknown): string | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("error" in value) ||
    typeof value.error !== "string"
  ) {
    return null;
  }
  return value.error;
}

export async function fetchHealth(): Promise<{ ok: boolean }> {
  const response = await fetch(apiUrl("/health"));
  if (!response.ok) {
    throw new Error("health check failed");
  }

  const health = parseHealth(await response.json());
  if (!health) {
    throw new Error("health check failed");
  }
  return health;
}

export async function fetchNotes(): Promise<Array<Note>> {
  const response = await fetch(apiUrl("/api/notes"));
  if (!response.ok) {
    const message =
      parseErrorMessage(await response.json().catch(() => null)) ?? "failed to load notes";
    throw new Error(message);
  }

  const notes = parseNotes(await response.json());
  if (!notes) {
    throw new Error("failed to load notes");
  }
  return notes;
}

export async function createNote(input: { title: string; content: string }): Promise<Note> {
  const response = await fetch(apiUrl("/api/notes"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const message =
      parseErrorMessage(await response.json().catch(() => null)) ?? "failed to create note";
    throw new Error(message);
  }

  const note = parseNote(await response.json());
  if (!note) {
    throw new Error("failed to create note");
  }
  return note;
}
