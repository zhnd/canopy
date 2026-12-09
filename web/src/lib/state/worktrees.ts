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
  byWorktree: ByWorktree<T>,
  worktree: string,
  initial: T,
  patch: Partial<T> | ((entry: T) => Partial<T>),
): ByWorktree<T> | null {
  const prev = byWorktree[worktree] ?? { ...initial, at: 0 };
  const p = typeof patch === "function" ? patch(prev) : patch;
  if ((Object.keys(p) as (keyof T)[]).every((k) => Object.is(p[k], prev[k]))) return null;
  let next: ByWorktree<T> = { ...byWorktree, [worktree]: { ...prev, ...p, at: Date.now() } };
  const names = Object.keys(next);
  if (names.length > MAX_WORKTREES) {
    const keep = names.sort((a, b) => next[b].at - next[a].at).slice(0, MAX_WORKTREES);
    next = Object.fromEntries(keep.map((k) => [k, next[k]]));
  }
  return next;
}

/** Rename a saved store's fields (persist `migrate`), keeping the rest. */
export function renameFields(state: unknown, names: Record<string, string>): unknown {
  const s = { ...(state as Record<string, unknown>) };
  for (const [from, to] of Object.entries(names)) {
    if (!(from in s)) continue;
    s[to] = s[from];
    delete s[from];
  }
  return s;
}

/** Version 1 of the per-worktree stores called their map `byWt`. */
export const migrateByWorktree = (state: unknown, version: number) =>
  version < 2 ? renameFields(state, { byWt: "byWorktree" }) : state;
