import type { Worktree } from "@/api";

/**
 * Where a worktree lives, as short as stays unambiguous: inside the main
 * worktree as `./…` (the usual `.worktrees/<branch>` layout), anywhere else
 * as its full path.
 */
export function worktreeLocation(w: Worktree, mainPath: string | null): string {
  if (!mainPath || w.path === mainPath) return w.path;
  return w.path.startsWith(`${mainPath}/`) ? `./${w.path.slice(mainPath.length + 1)}` : w.path;
}
