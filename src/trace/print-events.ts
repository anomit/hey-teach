/**
 * Pretty-print FailproofAI JSONL.
 *
 * Default spool is ~/.failproofai/custom-agents/events (daemon ingest).
 * Leftover workspace files under .hey-teach/failproofai/events still print.
 *
 *   npm run traces
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = process.cwd();

function daemonEventsDir(): string {
  const home =
    process.env.FAILPROOFAI_HOME?.trim() ||
    path.join(os.homedir(), ".failproofai");
  return path.join(home, "custom-agents", "events");
}

function isolatedEventsDir(): string | undefined {
  const raw = process.env.HEY_TEACH_TRACE_DIR?.trim();
  if (!raw) return undefined;
  return path.join(path.resolve(root, raw), "events");
}

function eventDirs(): Array<{ label: string; dir: string }> {
  const out: Array<{ label: string; dir: string }> = [];
  const isolated = isolatedEventsDir();
  if (isolated) out.push({ label: "HEY_TEACH_TRACE_DIR", dir: isolated });
  out.push({ label: "daemon spool (Cloud ingest)", dir: daemonEventsDir() });
  out.push({
    label: "legacy workspace spool (daemon does NOT watch this — not on Cloud)",
    dir: path.join(root, ".hey-teach", "failproofai", "events"),
  });
  const seen = new Set<string>();
  return out.filter((d) => {
    if (seen.has(d.dir)) return false;
    seen.add(d.dir);
    return true;
  });
}

function jsonlFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((n) => n.endsWith(".jsonl"))
    .map((n) => path.join(dir, n))
    .sort();
}

function printFile(file: string): void {
  console.log(`# ${path.basename(file)}`);
  const lines = fs.readFileSync(file, "utf8").split("\n").filter(Boolean);
  const types: string[] = [];
  for (const line of lines) {
    const ev = JSON.parse(line) as { type?: string };
    types.push(ev.type ?? "?");
  }
  console.log(`  ${types.join(" → ")}`);
  console.log();
  for (const line of lines) {
    const ev = JSON.parse(line) as Record<string, unknown>;
    const slim: Record<string, unknown> = {
      type: ev.type,
      agent_id: ev.agent_id,
      session_id: ev.session_id,
    };
    if (ev.tool_name) slim.tool_name = ev.tool_name;
    if (ev.outcome) slim.outcome = ev.outcome;
    if (ev.hook_name) slim.hook_name = ev.hook_name;
    if (ev.stop_reason) slim.stop_reason = ev.stop_reason;
    if (ev.goal) slim.goal = ev.goal;
    console.log(JSON.stringify(slim));
  }
  console.log();
}

function main(): void {
  process.stdout.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EPIPE") process.exit(0);
  });

  console.log(`workspace  ${root}\n`);

  let printed = 0;
  for (const { label, dir } of eventDirs()) {
    const files = jsonlFiles(dir);
    console.log(`${label}`);
    console.log(`  ${dir}  (${files.length} file(s))`);
    if (files.length === 0) {
      console.log();
      continue;
    }
    console.log();
    for (const file of files) {
      printFile(file);
      printed += 1;
    }
  }

  if (printed === 0) {
    console.error(`No JSONL found.

The Cloud dashboard shows Cursor (this IDE) from ~/.failproofai hook/session
collectors. Hey Teach is a *custom agent* — it must write to:

  ${daemonEventsDir()}

failproofaid ships those files and then deletes them, so an empty dir after a
run often means ingest worked. Filter the dashboard for agent_id = hey-teach.

  printf 'hello\\n/quit\\n' | npm run start -- --new --model mock --trace failproof
  npm run traces

Local-only (daemon will not see it):

  HEY_TEACH_TRACE_DIR=.hey-teach/failproofai npm run start -- --new --model mock`);
    process.exit(1);
  }
}

main();
