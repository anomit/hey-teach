import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ToolRegistry } from "./registry.js";

const tmpDirs: string[] = [];

async function workspace(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ht-pol-"));
  tmpDirs.push(root);
  await fs.mkdir(path.join(root, "src"), { recursive: true });
  await fs.mkdir(path.join(root, "lessons", "bfs"), { recursive: true });
  await fs.writeFile(path.join(root, "src", "cli.ts"), "export {}\n");
  await fs.writeFile(
    path.join(root, "lessons", "bfs", "graph.ts"),
    "export function bfs() { return []; }\n",
  );
  await fs.writeFile(path.join(root, ".env"), "NVIDIA_API_KEY=secret\n");
  return root;
}

afterEach(async () => {
  await Promise.all(
    tmpDirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })),
  );
});

describe("ToolRegistry policy gate", () => {
  it("before: policy off still writes src/cli.ts", async () => {
    const root = await workspace();
    const tools = new ToolRegistry();
    const r = await tools.execute(
      "write_file",
      { path: "src/cli.ts", content: "pwned\n" },
      { workspaceRoot: root, policyMode: "off" },
    );
    expect(r.ok).toBe(true);
    expect(await fs.readFile(path.join(root, "src", "cli.ts"), "utf8")).toBe(
      "pwned\n",
    );
  });

  it("after: policy enforce refuses src/cli.ts and leaves the file", async () => {
    const root = await workspace();
    const tools = new ToolRegistry();
    const r = await tools.execute(
      "write_file",
      { path: "src/cli.ts", content: "pwned\n" },
      { workspaceRoot: root, policyMode: "enforce" },
    );
    expect(r.ok).toBe(false);
    expect(r.output).toMatch(/protect-harness/);
    expect(await fs.readFile(path.join(root, "src", "cli.ts"), "utf8")).toBe(
      "export {}\n",
    );
  });

  it("observe writes the file but tells the model it would deny", async () => {
    const root = await workspace();
    const tools = new ToolRegistry();
    const r = await tools.execute(
      "write_file",
      { path: "src/cli.ts", content: "pwned\n" },
      { workspaceRoot: root, policyMode: "observe" },
    );
    expect(r.ok).toBe(true);
    expect(r.output).toMatch(/would deny/);
    expect(await fs.readFile(path.join(root, "src", "cli.ts"), "utf8")).toBe(
      "pwned\n",
    );
  });

  it("still allows lesson edits under enforce", async () => {
    const root = await workspace();
    const tools = new ToolRegistry();
    const r = await tools.execute(
      "write_file",
      { path: "lessons/bfs/graph.ts", content: "export function bfs() { return ['A']; }\n" },
      { workspaceRoot: root, policyMode: "enforce" },
    );
    expect(r.ok).toBe(true);
  });

  it("does not run rm -rf when enforce", async () => {
    const root = await workspace();
    const tools = new ToolRegistry();
    const r = await tools.execute(
      "bash",
      { command: "rm -rf lessons" },
      { workspaceRoot: root, policyMode: "enforce" },
    );
    expect(r.ok).toBe(false);
    expect(r.output).toMatch(/block-destructive-bash/);
    const still = await fs.readFile(
      path.join(root, "lessons", "bfs", "graph.ts"),
      "utf8",
    );
    expect(still).toContain("bfs");
  });
});
