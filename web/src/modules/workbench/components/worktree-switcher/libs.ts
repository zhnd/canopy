import type { Worktree } from "@/api";

export function worktreeLabel(w: Worktree) {
  return w.branch ?? (w.head ? `${w.head.slice(0, 7)}（分离）` : "未知");
}
