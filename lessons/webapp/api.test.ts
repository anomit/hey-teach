import { beforeEach, describe, expect, it } from "vitest";
import { handleItems } from "./api";
import { createItem, resetStore } from "./store";

describe("handleItems", () => {
  beforeEach(() => resetStore());

  it("GET without userId is 400 — do not dump the whole table", () => {
    createItem("ada", "secret");
    const res = handleItems({ method: "GET", url: "/api/items" });
    expect(res.status).toBe(400);
    expect(
      handleItems({ method: "GET", url: "/api/items?userId=%20" }).status,
    ).toBe(400);
  });

  it("GET ?userId=ada does not include bob", () => {
    createItem("ada", "ada-note");
    createItem("bob", "bob-note");
    const res = handleItems({
      method: "GET",
      url: "/api/items?userId=ada",
    });
    expect(res.status).toBe(200);
    const items = (res.json as { items: Array<{ title: string }> }).items;
    expect(items.map((i) => i.title)).toEqual(["ada-note"]);
  });

  it("POST requires userId and title", () => {
    expect(
      handleItems({
        method: "POST",
        url: "/api/items",
        body: JSON.stringify({ title: "note" }),
      }).status,
    ).toBe(400);
    const ok = handleItems({
      method: "POST",
      url: "/api/items",
      body: JSON.stringify({ userId: "ada", title: "note" }),
    });
    expect(ok.status).toBe(201);
  });
});
