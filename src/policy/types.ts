/**
 * PreToolUse verdicts — same three decisions as FailproofAI policies.
 * See: docs/FAILPROOF.md, .failproofai/policies/hey-teach-policies.mjs
 */

export const POLICY_MODES = ["off", "observe", "enforce"] as const;
export type PolicyMode = (typeof POLICY_MODES)[number];

export function isPolicyMode(s: string): s is PolicyMode {
  return (POLICY_MODES as readonly string[]).includes(s);
}

export type PolicyDecision = "allow" | "deny" | "instruct";

export interface PolicyResult {
  decision: PolicyDecision;
  reason?: string;
  /** Policy name that produced a non-allow. Undefined on allow. */
  policy?: string;
}

export interface PolicyContext {
  eventType: "PreToolUse";
  toolName: string;
  toolInput: Record<string, unknown>;
  session?: { cwd?: string; id?: string };
}

export interface PolicyRule {
  name: string;
  description: string;
  match?: { events?: string[] };
  fn: (ctx: PolicyContext) => PolicyResult | Promise<PolicyResult>;
}

export function allow(reason?: string): PolicyResult {
  return { decision: "allow", reason };
}

export function deny(reason: string): PolicyResult {
  return { decision: "deny", reason };
}

export function instruct(reason: string): PolicyResult {
  return { decision: "instruct", reason };
}
