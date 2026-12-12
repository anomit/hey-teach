/**
 * Map Hey Teach tool names/args onto FailproofAI's canonical vocabulary
 * so the same policy file works with `fp policies test --tool Bash`.
 */

export function canonicalToolName(name: string): string {
  switch (name) {
    case "bash":
      return "Bash";
    case "read_file":
      return "Read";
    case "write_file":
      return "Write";
    case "edit_file":
      return "Edit";
    default:
      return name;
  }
}

export function canonicalToolInput(
  name: string,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const canon = canonicalToolName(name);
  if (canon === "Bash") {
    return { command: String(args.command ?? "") };
  }
  if (canon === "Read") {
    return { file_path: String(args.path ?? args.file_path ?? "") };
  }
  if (canon === "Write") {
    return {
      file_path: String(args.path ?? args.file_path ?? ""),
      content: args.content,
    };
  }
  if (canon === "Edit") {
    return {
      file_path: String(args.path ?? args.file_path ?? ""),
      old_string: args.old_string,
      new_string: args.new_string,
    };
  }
  return { ...args };
}

export function isBash(toolName: string | undefined): boolean {
  return toolName === "Bash" || toolName === "bash";
}

export function isWriteLike(toolName: string | undefined): boolean {
  return (
    toolName === "Write" ||
    toolName === "write_file" ||
    toolName === "Edit" ||
    toolName === "edit_file"
  );
}

export function isRead(toolName: string | undefined): boolean {
  return toolName === "Read" || toolName === "read_file";
}

/** `file_path` (canonical) or `path` (Hey Teach). */
export function filePathOf(input: Record<string, unknown> | undefined): string {
  return String(input?.file_path ?? input?.path ?? "");
}

export function commandOf(input: Record<string, unknown> | undefined): string {
  return String(input?.command ?? "");
}

/** Write `content` or Edit `new_string`. */
export function writeBodyOf(input: Record<string, unknown> | undefined): string {
  return String(input?.content ?? input?.new_string ?? "");
}

/** Relative posix-ish path for matching: strip `./`, backslashes, extra slashes. */
export function normalizeRelPath(p: string): string {
  return p
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/+/g, "/");
}
