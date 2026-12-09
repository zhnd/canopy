import type { TokenEventBase } from "@pierre/diffs/react";

import type { FileContent } from "@/api";

export function formatSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Explain a side we can't render as text, or null if it is text. */
export function unrenderable(c: FileContent | null): string | null {
  if (!c || c.kind === "text") return null;
  if (c.kind === "binary") return `二进制文件（${formatSize(c.size)}）`;
  return `文件过大（${formatSize(c.size)}，上限 ${formatSize(c.limit)}）`;
}

export function tokenClickOption(path: string, onJump: (token: string, fromPath: string) => void) {
  return (props: TokenEventBase, event: MouseEvent) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    onJump(props.tokenText, path);
  };
}
