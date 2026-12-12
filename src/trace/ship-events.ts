/**
 * Copy leftover workspace JSONL into the daemon spool so Cloud can ingest it.
 * Run from a normal terminal (this IDE agent cannot write ~/.failproofai).
 *
 *   npm run traces:ship
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const src = path.join(process.cwd(), ".hey-teach", "failproofai", "events");
const dest = path.join(
  process.env.FAILPROOFAI_HOME?.trim() || path.join(os.homedir(), ".failproofai"),
  "custom-agents",
  "events",
);

function main(): void {
  if (!fs.existsSync(src)) {
    console.error(`No leftover workspace events:\n  ${src}`);
    process.exit(1);
  }
  fs.mkdirSync(dest, { recursive: true });
  const files = fs
    .readdirSync(src)
    .filter((n) => n.endsWith(".jsonl"))
    .sort();
  if (files.length === 0) {
    console.error(`Workspace events dir is empty:\n  ${src}`);
    process.exit(1);
  }

  const envs = new Set<string>();
  let copied = 0;
  let skipped = 0;
  for (const name of files) {
    const from = path.join(src, name);
    const to = path.join(dest, name);
    if (fs.existsSync(to)) {
      skipped += 1;
      continue;
    }
    const body = fs.readFileSync(from, "utf8");
    for (const line of body.split("\n").filter(Boolean)) {
      try {
        const ev = JSON.parse(line) as { environment?: string };
        if (ev.environment) envs.add(ev.environment);
      } catch {
        /* skip bad line */
      }
    }
    fs.copyFileSync(from, to);
    copied += 1;
  }

  console.log(`source   ${src}`);
  console.log(`dest     ${dest}`);
  console.log(`copied   ${copied}  skipped (already there) ${skipped}`);
  console.log(
    `env on those events: ${[...envs].join(", ") || "(none)"}`,
  );
  console.log(`
failproofaid watches dest, ships, then deletes. An empty dest after a few
seconds is success.

Cloud: Trace → Live Events (not Sessions first).
  agent = hey-teach
  environment = ${[...envs].join(" or ") || "local"}
  (leftover files from the isolated spool are usually "dev", not "local")
`);
}

main();
