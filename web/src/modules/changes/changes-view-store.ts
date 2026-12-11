import { create } from "zustand";

export type ChangeStatusFilter = "all" | "unreviewed" | "stale" | "commented";

type ViewState = {
  /** Path filter of the side bar. */
  filter: string;
  /** Status filter chip ("all" | "unreviewed" | "stale" | "commented"). */
  statusFilter: ChangeStatusFilter;
  /** Folders closed in the tree, by path. */
  closed: string[];
  /** Generated and lock files whose diff the reader chose to show (they start folded). */
  unfolded: string[];
  /** For a file changed since it was reviewed: show its whole change against HEAD, not only what changed since. */
  wholeChange: boolean;
};

const INITIAL: ViewState = { filter: "", statusFilter: "all", closed: [], unfolded: [], wholeChange: false };

type ChangesViewStore = {
  byWorktree: Record<string, ViewState>;
  setFilter: (worktree: string, filter: string) => void;
  setStatusFilter: (worktree: string, statusFilter: ChangeStatusFilter) => void;
  toggleDir: (worktree: string, path: string) => void;
  /** Open the folders that hold a file, so the side bar can show it. */
  reveal: (worktree: string, path: string) => void;
  unfold: (worktree: string, path: string) => void;
  setWholeChange: (worktree: string, whole: boolean) => void;
};

/**
 * What the Changes side bar shows: its filter, status filter and closed folders, per
 * worktree. A store, not the pane's own state, because the review steps
 * through the same files in the same order (⌥↓ / ⌥↑, "标为已阅"), and the
 * review's own choices (folded generated files, the whole change or only what
 * changed since review). Not saved: a new window starts unfiltered with every
 * folder open.
 */
export const useChangesView = create<ChangesViewStore>()((set, get) => {
  const update = (worktree: string, patch: (v: ViewState) => ViewState | null) => {
    const next = patch(get().byWorktree[worktree] ?? INITIAL);
    if (next) set({ byWorktree: { ...get().byWorktree, [worktree]: next } });
  };
  return {
    byWorktree: {},
    setFilter: (worktree, filter) => update(worktree, (v) => (v.filter === filter ? null : { ...v, filter })),
    setStatusFilter: (worktree, statusFilter) =>
      update(worktree, (v) => (v.statusFilter === statusFilter ? null : { ...v, statusFilter })),
    toggleDir: (worktree, path) =>
      update(worktree, (v) => ({
        ...v,
        closed: v.closed.includes(path) ? v.closed.filter((p) => p !== path) : [...v.closed, path],
      })),
    unfold: (worktree, path) =>
      update(worktree, (v) => (v.unfolded.includes(path) ? null : { ...v, unfolded: [...v.unfolded, path] })),
    setWholeChange: (worktree, whole) =>
      update(worktree, (v) => (v.wholeChange === whole ? null : { ...v, wholeChange: whole })),
    reveal: (worktree, path) =>
      update(worktree, (v) => {
        const closed = v.closed.filter((dir) => !path.startsWith(`${dir}/`));
        return closed.length === v.closed.length ? null : { ...v, closed };
      }),
  };
});

/** A worktree's side bar view state. */
export function useChangesViewState(worktree: string | null): ViewState {
  return useChangesView((s) => (worktree && s.byWorktree[worktree]) || INITIAL);
}
