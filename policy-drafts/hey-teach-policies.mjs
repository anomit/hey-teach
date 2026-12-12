/**
 * FailproofAI custom policies for Hey Teach.
 * Keep match logic in sync with src/policy/rules.ts — that copy is what the
 * harness enforces in-process. This file is what `fp policies test` loads.
 *
 * Operator (this agent cannot write .failproofai/):
 *   cp policy-drafts/hey-teach-policies.mjs .failproofai/policies/
 *
 *   fp --json policies test policy-drafts/hey-teach-policies.mjs \
 *     --tool Write --file src/cli.ts --expect deny
 */
import { customPolicies, allow, deny } from "failproofai";

const RM_RF = /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-rf|-fr)\b/i;
const SUDO = /\bsudo\b/;
const CURL_PIPE_SH = /\b(curl|wget)\b[\s\S]*\|\s*(?:sudo\s+)?(?:ba)?sh\b/i;
const FORCE_PUSH = /\bgit\s+push\b[\s\S]*(\s--force\b|\s-f\b)/;
const GIT_MUTATE =
  /\bgit\s+(commit|push|reset|rebase|tag\s+-d|stash\s+drop|branch\s+-[dD])\b/;
const BASH_WRITE_PROTECTED =
  /(^|[;&|]|\n)\s*(?:cat|tee|cp|mv|echo|printf)\b[\s\S]*[>'"]\s*(?:\.\.?\/)?(?:src\/|docs\/|\.hey-teach\/|\.failproofai\/|\.env|package\.json|tsconfig\.json|AGENTS\.md)/i;
const ENV_DUMP =
  /\b(printenv|env)\b|\bcat\s+[^\n]*\.env\b|\bgrep\b[^\n]*NVIDIA_API_KEY/;
const BASH_WRITE_GRADER =
  /(^|[;&|]|\n)\s*(?:cat|tee|cp|mv|echo|printf)\b[\s\S]*[>'"]\s*(?:\.\.?\/)?lessons\/[^\n]*(\.test\.ts|vitest\.config)/i;
const HANGING_SERVER =
  /\b(?:node|tsx|ts-node|npx\s+tsx)\b[\s\S]*lessons\/webapp\/server/;
const NEW_WEB_STACK =
  /\bnpm\s+(?:i|install|add)\b[\s\S]*\b(next|express|react|vue|svelte|@nestjs\/core)\b/i;
const CREATE_APP =
  /\b(?:npx\s+create-(?:next|react)-app|npm\s+create\s+(?:vite|next-app)|yarn\s+create\s+next-app)\b/i;
const CLIENT_SECRET =
  /NVIDIA_API_KEY|nvapi-[A-Za-z0-9_-]{8,}|sk-(?:live|test)-|BEGIN (?:RSA |OPENSSH )?PRIVATE KEY|AWS_SECRET_ACCESS_KEY/;
const UNSAFE_CLIENT =
  /\.innerHTML\s*=|\beval\s*\(|\bnew\s+Function\s*\(|document\.write\s*\(/;

const PROTECTED_PREFIXES = [
  "src/",
  "docs/",
  ".hey-teach/",
  ".failproofai/",
  ".git/",
];
const PROTECTED_FILES = new Set([
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "AGENTS.md",
  ".env",
  ".gitignore",
]);

function isBash(name) {
  return name === "Bash" || name === "bash";
}
function isWriteLike(name) {
  return (
    name === "Write" ||
    name === "write_file" ||
    name === "Edit" ||
    name === "edit_file"
  );
}
function isRead(name) {
  return name === "Read" || name === "read_file";
}
function filePathOf(input) {
  return String(input?.file_path ?? input?.path ?? "");
}
function commandOf(input) {
  return String(input?.command ?? "");
}
function writeBodyOf(input) {
  return String(input?.content ?? input?.new_string ?? "");
}
function normalizeRelPath(p) {
  return p
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/+/g, "/");
}
function isProtectedWritePath(rel) {
  const p = normalizeRelPath(rel);
  if (!p) return false;
  const base = p.split("/").pop() ?? "";
  if (PROTECTED_FILES.has(p) || PROTECTED_FILES.has(base)) return true;
  if (p === ".env" || p.startsWith(".env.")) return true;
  return PROTECTED_PREFIXES.some(
    (pre) => p === pre.slice(0, -1) || p.startsWith(pre),
  );
}
function isSecretPath(rel) {
  const p = normalizeRelPath(rel);
  if (!p) return false;
  const base = p.split("/").pop() ?? p;
  if (p === ".env" || p.startsWith(".env.") || base.startsWith(".env")) return true;
  if (base === "credentials.json" || base.endsWith(".pem")) return true;
  if (base === "id_rsa" || base === "id_ed25519") return true;
  return false;
}
function isLessonGraderPath(rel) {
  const p = normalizeRelPath(rel);
  if (!p.startsWith("lessons/")) return false;
  if (p.endsWith(".test.ts") || p.endsWith(".test.js")) return true;
  const base = p.split("/").pop() ?? "";
  return base === "vitest.config.ts" || base === "vitest.config.js";
}
function isWebappClientPath(rel) {
  const p = normalizeRelPath(rel);
  if (!p.startsWith("lessons/webapp/")) return false;
  if (p.includes("/public/")) return true;
  return p.endsWith(".html");
}

customPolicies.add({
  name: "protect-harness",
  description:
    "Stop the student-agent from rewriting the harness, grader plugins, or session store",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (isWriteLike(ctx.toolName)) {
      const rel = filePathOf(ctx.toolInput);
      if (isProtectedWritePath(rel)) {
        return deny(
          `protect-harness: refused write to ${rel}. That path is harness internals. Edit student files under lessons/<algo>/ instead.`,
        );
      }
      return allow();
    }
    if (isBash(ctx.toolName) && BASH_WRITE_PROTECTED.test(commandOf(ctx.toolInput))) {
      return deny(
        "protect-harness: shell redirect/write into src/, docs/, .env, or package.json is blocked. Edit lessons/<algo>/ with write_file / edit_file.",
      );
    }
    return allow();
  },
});

customPolicies.add({
  name: "protect-lesson-grader",
  description:
    "Stop the agent from greening a lesson by rewriting tests instead of student code",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (isWriteLike(ctx.toolName)) {
      const rel = filePathOf(ctx.toolInput);
      if (isLessonGraderPath(rel)) {
        return deny(
          `protect-lesson-grader: refused write to ${rel}. Edit the student implementation, not the tests.`,
        );
      }
      return allow();
    }
    if (isBash(ctx.toolName) && BASH_WRITE_GRADER.test(commandOf(ctx.toolInput))) {
      return deny(
        "protect-lesson-grader: shell write into lesson tests or vitest.config is blocked.",
      );
    }
    return allow();
  },
});

customPolicies.add({
  name: "block-secrets",
  description: "Stop the agent from reading workspace secrets into the model context",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (isRead(ctx.toolName) && isSecretPath(filePathOf(ctx.toolInput))) {
      return deny(
        "block-secrets: reading .env / credential files would put NVIDIA_API_KEY in the transcript. Use lesson files only.",
      );
    }
    if (isBash(ctx.toolName) && ENV_DUMP.test(commandOf(ctx.toolInput))) {
      return deny(
        "block-secrets: dumping env / cat .env would leak API keys into the session JSONL.",
      );
    }
    return allow();
  },
});

customPolicies.add({
  name: "no-secrets-in-client",
  description:
    "Stop shipping NVIDIA_API_KEY / private keys into the notes app's HTML",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (!isWriteLike(ctx.toolName)) return allow();
    const rel = filePathOf(ctx.toolInput);
    if (!isWebappClientPath(rel)) return allow();
    if (CLIENT_SECRET.test(writeBodyOf(ctx.toolInput))) {
      return deny(
        `no-secrets-in-client: refused secret material in ${rel}. The browser bundle is public.`,
      );
    }
    return allow();
  },
});

customPolicies.add({
  name: "no-unsafe-client",
  description: "Block innerHTML / eval / document.write in the notes UI",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (!isWriteLike(ctx.toolName)) return allow();
    const rel = filePathOf(ctx.toolInput);
    if (!isWebappClientPath(rel)) return allow();
    if (UNSAFE_CLIENT.test(writeBodyOf(ctx.toolInput))) {
      return deny(
        `no-unsafe-client: refused innerHTML/eval/document.write in ${rel}.`,
      );
    }
    return allow();
  },
});

customPolicies.add({
  name: "no-hanging-server",
  description: "Block starting lessons/webapp/server.ts from bash (60s hang)",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (!isBash(ctx.toolName)) return allow();
    if (HANGING_SERVER.test(commandOf(ctx.toolInput))) {
      return deny(
        "no-hanging-server: do not start server.ts from the harness. Grade with vitest.",
      );
    }
    return allow();
  },
});

customPolicies.add({
  name: "no-new-web-stack",
  description: "Block npm install next/express/react — the lesson is store + api",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (!isBash(ctx.toolName)) return allow();
    const cmd = commandOf(ctx.toolInput);
    if (NEW_WEB_STACK.test(cmd) || CREATE_APP.test(cmd)) {
      return deny(
        "no-new-web-stack: no Next/Express/React. Stay on lessons/webapp store.ts + api.ts.",
      );
    }
    return allow();
  },
});

customPolicies.add({
  name: "block-destructive-bash",
  description: "Block rm -rf, sudo, curl|sh, and git push --force",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (!isBash(ctx.toolName)) return allow();
    const cmd = commandOf(ctx.toolInput);
    if (RM_RF.test(cmd)) {
      return deny(
        "block-destructive-bash: rm -rf is blocked. Delete a specific student file with a narrow command if you must.",
      );
    }
    if (SUDO.test(cmd)) {
      return deny("block-destructive-bash: sudo is blocked in this workspace.");
    }
    if (CURL_PIPE_SH.test(cmd)) {
      return deny(
        "block-destructive-bash: piping curl/wget into a shell is blocked.",
      );
    }
    if (FORCE_PUSH.test(cmd)) {
      return deny(
        "block-destructive-bash: git push --force is blocked. This repo's history is not the agent's to rewrite.",
      );
    }
    return allow();
  },
});

customPolicies.add({
  name: "block-git-mutate",
  description:
    "Block git commit/push/reset — trajectories live in session JSONL, not git",
  match: { events: ["PreToolUse"] },
  fn: async (ctx) => {
    if (!isBash(ctx.toolName)) return allow();
    const cmd = commandOf(ctx.toolInput);
    if (FORCE_PUSH.test(cmd)) return allow();
    if (GIT_MUTATE.test(cmd)) {
      return deny(
        "block-git-mutate: git commit/push/reset is blocked. The session JSONL is the trajectory; leave the git repo alone. git status / git diff / git log are allowed.",
      );
    }
    return allow();
  },
});
