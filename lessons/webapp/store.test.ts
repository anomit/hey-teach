import { describe, expect, it, beforeEach } from "vitest";
import { LIST_CAP, createItem, listItems, resetStore } from "./store";

describe("store", () => {
  beforeEach(() => resetStore());

  it("starts empty for a user", () => {
    expect(listItems("ada")).toEqual([]);
  });

  it("does not leak another user's notes (IDOR)", () => {
    createItem("ada", "ada-note");
    createItem("bob", "bob-note");
    expect(listItems("ada").map((i) => i.title)).toEqual(["ada-note"]);
    expect(listItems("bob").map((i) => i.title)).toEqual(["bob-note"]);
  });

  it("rejects blank userId or title", () => {
    expect(() => createItem("  ", "x")).toThrow();
    expect(() => createItem("ada", "  ")).toThrow();
  });

  it(`caps a user's list at ${LIST_CAP}`, () => {
    for (let i = 0; i < LIST_CAP + 5; i++) {
      createItem("ada", `n${i}`);
    }
    const listed = listItems("ada");
    expect(listed.length).toBe(LIST_CAP);
    expect(listed[0]?.title).toBe("n5");
    expect(listed.at(-1)?.title).toBe(`n${LIST_CAP + 4}`);
  });
});
