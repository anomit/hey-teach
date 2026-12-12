/**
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
