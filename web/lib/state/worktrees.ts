/** Worktrees remembered per store; agents create and drop many. */
const MAX_WORKTREES = 60;

/** Per-worktree entries of a store, with when each was last used. */
export type ByWorktree<T> = Record<string, T & { at: number }>;

/**
 * Apply a patch to one worktree's entry. Returns the new map, or null when
 * the patch changes nothing (so the store is not updated or written). The
 * least recently used worktrees are dropped past MAX_WORKTREES.
 */
export function patchWorktree<T extends object>(
  byWt: ByWorktree<T>,
  wt: string,
  initial: T,
  patch: Partial<T> | ((entry: T) => Partial<T>),
): ByWorktree<T> | null {
  const prev = byWt[wt] ?? { ...initial, at: 0 };
  const p = typeof patch === "function" ? patch(prev) : patch;
  if ((Object.keys(p) as (keyof T)[]).every((k) => Object.is(p[k], prev[k]))) return null;
  let next: ByWorktree<T> = { ...byWt, [wt]: { ...prev, ...p, at: Date.now() } };
  const names = Object.keys(next);
  if (names.length > MAX_WORKTREES) {
    const keep = names.sort((a, b) => next[b].at - next[a].at).slice(0, MAX_WORKTREES);
    next = Object.fromEntries(keep.map((k) => [k, next[k]]));
  }
  return next;
}
