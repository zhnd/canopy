import { create } from "zustand";

type ViewState = {
  /** Path filter of the side bar. */
  filter: string;
  /** Folders closed in the tree, by path. */
  closed: string[];
};

const INITIAL: ViewState = { filter: "", closed: [] };

type ChangesViewStore = {
  byWorktree: Record<string, ViewState>;
  setFilter: (worktree: string, filter: string) => void;
  toggleDir: (worktree: string, path: string) => void;
  /** Open the folders that hold a file, so the side bar can show it. */
  reveal: (worktree: string, path: string) => void;
};

/**
 * What the Changes side bar shows: its filter and closed folders, per
 * worktree. A store, not the pane's own state, because the review steps
 * through the same files in the same order (⌥↓ / ⌥↑, "标为已阅"). Not saved:
 * a new window starts unfiltered with every folder open.
 */
export const useChangesView = create<ChangesViewStore>()((set, get) => {
  const update = (worktree: string, patch: (v: ViewState) => ViewState | null) => {
    const next = patch(get().byWorktree[worktree] ?? INITIAL);
    if (next) set({ byWorktree: { ...get().byWorktree, [worktree]: next } });
  };
  return {
    byWorktree: {},
    setFilter: (worktree, filter) => update(worktree, (v) => (v.filter === filter ? null : { ...v, filter })),
    toggleDir: (worktree, path) =>
      update(worktree, (v) => ({
        ...v,
        closed: v.closed.includes(path) ? v.closed.filter((p) => p !== path) : [...v.closed, path],
      })),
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
