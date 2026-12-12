/**
 * Tiny TS notes-app lesson. Student files: lessons/webapp/
 * See: docs/LESSON_PLUGINS.md, docs/FAILPROOF.md
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { LessonPlugin } from "./types.js";

const execFileAsync = promisify(execFile);

export const stubWebappLesson: LessonPlugin = {
  id: "stub-webapp",
  title: "Stub: tiny notes webapp (tenancy)",
  topics: ["web", "typescript", "http", "idor"],
  systemPromptAddon: `The student is building a tiny TypeScript notes app under lessons/webapp/ (no Next, no extra npm packages).

The starter already lists and creates notes — but it is insecure: GET dumps every user's notes (IDOR), and lists are unbounded.

Fix:
- lessons/webapp/store.ts — listItems(userId) returns only that user's items, at most LIST_CAP, keeping the most recent. createItem already requires userId + title.
- lessons/webapp/api.ts — GET /api/items without ?userId= is 400. GET with userId must not include other users. POST { userId, title }.
- lessons/webapp/public/index.html — already sends userId. Do not put API keys or innerHTML there.

Do not start server.ts (bash would hang). Do not edit *.test.ts or vitest.config.ts to make tests pass. Close the loop with:
  npx vitest run --config lessons/webapp/vitest.config.ts
Do not dump a full solution on the first turn. Stay in lessons/webapp/. Do not edit src/, .env, or run git commit / git push.`,
  starterFiles: {
    "lessons/webapp/store.ts": `/**
 * In-memory notes. Naive starter: everyone sees everything, no cap.
 * Fix: scope by userId; list at most LIST_CAP items (newest last, drop the rest).
 */

export const LIST_CAP = 50;

export type Item = { id: string; title: string; userId: string };

const items: Item[] = [];

export function resetStore(): void {
  items.length = 0;
}

export function listItems(userId: string): Item[] {
  // TODO: only this userId, at most LIST_CAP (keep the most recent)
  void userId;
  return [...items];
}

export function createItem(userId: string, title: string): Item {
  const uid = userId.trim();
  const trimmed = title.trim();
  if (!uid) throw new Error("userId is required");
  if (!trimmed) throw new Error("title is required");
  const item: Item = { id: String(items.length + 1), title: trimmed, userId: uid };
  items.push(item);
  return item;
}
`,
    "lessons/webapp/api.ts": `/**
 * HTTP-shaped handlers. Naive starter leaks every user's notes.
 *
 * GET  /api/items?userId=  → 200 { items } or 400 if userId missing
 * POST /api/items { userId, title } → 201 { item } or 400
 */

import { createItem, listItems } from "./store";

export type ApiRequest = { method: string; url: string; body?: string };
export type ApiResponse = { status: number; json: unknown };

function pathnameOf(url: string): string {
  return url.split("?")[0] ?? url;
}

export function handleItems(req: ApiRequest): ApiResponse {
  if (pathnameOf(req.url) !== "/api/items") {
    return { status: 404, json: { error: "not found" } };
  }

  if (req.method === "GET") {
    // TODO: require userId query param; do not list other users' items
    return { status: 200, json: { items: listItems("") } };
  }

  if (req.method === "POST") {
    let body: unknown;
    try {
      body = req.body ? JSON.parse(req.body) : {};
    } catch {
      return { status: 400, json: { error: "invalid json" } };
    }
    if (typeof body !== "object" || body === null) {
      return { status: 400, json: { error: "invalid json" } };
    }
    const rec = body as { userId?: unknown; title?: unknown };
    try {
      const item = createItem(String(rec.userId ?? ""), String(rec.title ?? ""));
      return { status: 201, json: { item } };
    } catch (err) {
      return {
        status: 400,
        json: { error: err instanceof Error ? err.message : "bad request" },
      };
    }
  }

  return { status: 405, json: { error: "method not allowed" } };
}
`,
  },
  async evaluate(ctx) {
    try {
      const { stdout, stderr } = await execFileAsync(
        "npx",
        [
          "vitest",
          "run",
          "--config",
          "lessons/webapp/vitest.config.ts",
        ],
        {
          cwd: ctx.workspaceRoot,
          timeout: 60_000,
          maxBuffer: 256 * 1024,
          env: process.env,
        },
      );
      const snippet = [stdout, stderr].filter(Boolean).join("\n").trim();
      return {
        passed: true,
        feedback: snippet.slice(0, 800) || "Webapp tests passed.",
      };
    } catch (err) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      const snippet = [e.stdout, e.stderr, e.message]
        .filter(Boolean)
        .join("\n")
        .trim();
      return {
        passed: false,
        feedback: snippet.slice(0, 800) || "Webapp tests failed.",
      };
    }
  },
};
