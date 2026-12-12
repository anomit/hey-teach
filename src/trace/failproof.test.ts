import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { daemonSpoolDir, isolatedSpoolDir } from "./failproof.js";

const prevDir = process.env.HEY_TEACH_TRACE_DIR;
const prevHome = process.env.FAILPROOFAI_HOME;

afterEach(() => {
  if (prevDir === undefined) delete process.env.HEY_TEACH_TRACE_DIR;
  else process.env.HEY_TEACH_TRACE_DIR = prevDir;
  if (prevHome === undefined) delete process.env.FAILPROOFAI_HOME;
  else process.env.FAILPROOFAI_HOME = prevHome;
});

describe("trace spool", () => {
  it("defaults to the daemon custom-agents dir", () => {
    delete process.env.FAILPROOFAI_HOME;
    expect(daemonSpoolDir().replace(/\\/g, "/")).toMatch(
      /\.failproofai\/custom-agents$/,
    );
  });

  it("isolates only when HEY_TEACH_TRACE_DIR is set", () => {
    delete process.env.HEY_TEACH_TRACE_DIR;
    expect(isolatedSpoolDir("/tmp/ws")).toBeUndefined();
    process.env.HEY_TEACH_TRACE_DIR = ".hey-teach/failproofai";
    expect(isolatedSpoolDir("/tmp/ws")).toBe(
      path.resolve("/tmp/ws", ".hey-teach/failproofai"),
    );
  });
});
