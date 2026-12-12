/**
 * Tool contract — name, JSON-schema params, execute → ToolResult.
 * Schemas go to the model; execute() runs locally. See: docs/TOOLS.md
 */

import type { PolicyMode } from "../policy/types.js";

export interface ToolContext {
  workspaceRoot: string;
  sessionId?: string;
  /** Default enforce when omitted by the CLI. Tests may pass off/observe. */
  policyMode?: PolicyMode;
}

export interface ToolResult {
  ok: boolean;
  output: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON Schema object for function parameters */
  parameters: Record<string, unknown>;
  execute(args: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult>;
}
