/**
 * Run Hey Teach PreToolUse policies. First deny wins.
 * Tracing of hook_triggered / hook_completed is best-effort (see src/trace/).
 */

import { randomUUID } from "node:crypto";
import { canonicalToolInput, canonicalToolName } from "./canonical.js";
import { heyTeachPolicies } from "./rules.js";
import type { PolicyContext, PolicyMode, PolicyResult } from "./types.js";
import { allow } from "./types.js";
import { emitHookPair } from "../trace/failproof.js";

export async function evaluatePreToolUse(opts: {
  toolName: string;
  args: Record<string, unknown>;
  workspaceRoot: string;
  sessionId?: string;
  mode: PolicyMode;
}): Promise<PolicyResult> {
  if (opts.mode === "off") return allow();

  const ctx: PolicyContext = {
    eventType: "PreToolUse",
    toolName: canonicalToolName(opts.toolName),
    toolInput: canonicalToolInput(opts.toolName, opts.args),
    session: { cwd: opts.workspaceRoot, id: opts.sessionId },
  };

  let verdict: PolicyResult = allow();
  for (const rule of heyTeachPolicies) {
    const events = rule.match?.events;
    if (events && !events.includes("PreToolUse")) continue;
    const result = await rule.fn(ctx);
    if (result.decision === "allow") continue;
    verdict = { ...result, policy: rule.name };
    break;
  }

  const hookId = randomUUID();
  emitHookPair({
    hookName: "PreToolUse",
    hookId,
    input: {
      toolName: ctx.toolName,
      toolInput: ctx.toolInput,
      mode: opts.mode,
    },
    outcome: verdict.decision,
    output: {
      policy: verdict.policy,
      reason: verdict.reason,
      mode: opts.mode,
    },
  });

  return verdict;
}

/** Prefix the tool result so the model (and CLI) see the policy decision. */
export function applyPolicyToResult(
  mode: PolicyMode,
  verdict: PolicyResult,
  executed: { ok: boolean; output: string } | undefined,
): { ok: boolean; output: string } {
  if (verdict.decision === "allow") {
    return executed ?? { ok: true, output: "" };
  }

  const name = verdict.policy ?? "policy";
  const reason = verdict.reason ?? verdict.decision;

  if (mode === "enforce" && verdict.decision === "deny") {
    return { ok: false, output: `policy deny (${name}): ${reason}` };
  }

  // observe: tool still ran; instruct: tool ran with guidance
  const prefix =
    verdict.decision === "deny"
      ? `[failproofai observe] would deny (${name}): ${reason}\n`
      : `[failproofai instruct] (${name}): ${reason}\n`;
  const body = executed?.output ?? "";
  return {
    ok: executed?.ok ?? true,
    output: prefix + body,
  };
}
