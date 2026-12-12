/**
 * Optional FailproofAI SDK tracing. Fire-and-forget; never throws into the loop.
 *
 * Default spool is the daemon path (`~/.failproofai/custom-agents`) so
 * failproofaid can ship sessions to the Cloud dashboard as agent `hey-teach`.
 * Isolated workspace JSONL: HEY_TEACH_TRACE_DIR=.hey-teach/failproofai
 *
 * See: docs/FAILPROOF.md
 */

import os from "node:os";
import path from "node:path";
import * as failproofai from "@failproofai/sdk";
import { modelLabel, type ModelClient } from "../model/types.js";

let enabled = false;

export function tracingEnabled(): boolean {
  return enabled;
}

/** Daemon-watched spool (SDK default). */
export function daemonSpoolDir(): string {
  const home =
    process.env.FAILPROOFAI_HOME?.trim() ||
    path.join(os.homedir(), ".failproofai");
  return path.join(home, "custom-agents");
}

/** Isolated workspace spool, if HEY_TEACH_TRACE_DIR is set. */
export function isolatedSpoolDir(workspaceRoot: string): string | undefined {
  const raw = process.env.HEY_TEACH_TRACE_DIR?.trim();
  if (!raw) return undefined;
  return path.resolve(workspaceRoot, raw);
}

export function initFailproofTrace(opts: {
  workspaceRoot: string;
  enabled: boolean;
  environment?: string;
}): void {
  enabled = opts.enabled;
  if (!enabled) return;
  const isolated = isolatedSpoolDir(opts.workspaceRoot);
  failproofai.configure({
    // Match failproofaid collector.environment ("local") so Cloud's default
    // filter shows hey-teach next to Cursor, not a hidden "dev" bucket.
    environment:
      opts.environment ?? process.env.AGENTEYE_ENVIRONMENT ?? "local",
    flushInterval: 0.5,
    ...(isolated ? { baseDir: isolated } : {}),
  });
}

export function installTraceSignalHandlers(): void {
  if (!enabled) return;
  for (const [signal, code] of [
    ["SIGINT", 130],
    ["SIGTERM", 143],
  ] as const) {
    process.once(signal, () => {
      try {
        failproofai.flushSync();
      } catch {
        /* ignore */
      }
      process.exit(code);
    });
  }
}

export async function flushTrace(): Promise<void> {
  if (!enabled) return;
  try {
    await failproofai.flush();
  } catch {
    /* ignore */
  }
}

export function flushTraceSync(): void {
  if (!enabled) return;
  try {
    failproofai.flushSync();
  } catch {
    /* ignore */
  }
}

export async function withTurn<T>(
  sessionId: string,
  goal: string,
  body: () => Promise<T>,
): Promise<T> {
  if (!enabled) return body();
  return failproofai.session({ sessionId }, () =>
    failproofai.agent(
      "hey-teach",
      { goal: goal.slice(0, 240) },
      body,
    ),
  );
}

export async function withTool<T>(
  toolName: string,
  toolCallId: string,
  input: Record<string, unknown>,
  body: () => Promise<T>,
): Promise<T> {
  if (!enabled) return body();
  return failproofai.toolCall(toolName, { toolCallId, input }, body);
}

export function emitModelRequest(opts: {
  model: ModelClient;
  requestId: string;
  messages: Array<Record<string, unknown>>;
  tools?: Array<Record<string, unknown>>;
}): void {
  if (!enabled) return;
  failproofai.event.modelRequest({
    model: modelLabel(opts.model),
    requestId: opts.requestId,
    messages: opts.messages,
    tools: opts.tools,
  });
}

export function emitModelResponse(opts: {
  model: ModelClient;
  requestId: string;
  stopReason: string;
  duration_ms: number;
  error?: string;
}): void {
  if (!enabled) return;
  failproofai.event.modelResponse({
    model: modelLabel(opts.model),
    requestId: opts.requestId,
    stopReason: opts.stopReason,
    duration_ms: opts.duration_ms,
    ...(opts.error ? { error: opts.error } : {}),
  } as Parameters<typeof failproofai.event.modelResponse>[0]);
}

export function emitHookPair(opts: {
  hookName: string;
  hookId: string;
  input?: unknown;
  outcome: string;
  output?: unknown;
}): void {
  if (!enabled) return;
  try {
    failproofai.event.hookTriggered({
      hookName: opts.hookName,
      hookId: opts.hookId,
      triggerEvent: "PreToolUse",
      input: opts.input,
    });
    failproofai.event.hookCompleted({
      hookName: opts.hookName,
      hookId: opts.hookId,
      outcome: opts.outcome,
      output: opts.output,
    });
  } catch {
    /* no session bound — skip */
  }
}

export function traceSpoolDir(workspaceRoot: string): string {
  return isolatedSpoolDir(workspaceRoot) ?? daemonSpoolDir();
}
