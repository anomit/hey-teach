/**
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
