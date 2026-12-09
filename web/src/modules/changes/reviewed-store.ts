import { create } from "zustand";
import { persist } from "zustand/middleware";

import { sharedStorage } from "@/lib/state/storage";
import { type ByWorktree, patchWorktree } from "@/lib/state/worktrees";

type ReviewedState = { paths: string[] };

const INITIAL: ReviewedState = { paths: [] };

type ReviewedStore = {
  byWorktree: ByWorktree<ReviewedState>;
  toggle: (worktree: string, path: string) => void;
  mark: (worktree: string, path: string, reviewed: boolean) => void;
  /** Clear reviewed marks for files the agent just wrote to. */
  unmarkPaths: (worktree: string, paths: string[]) => void;
  clear: (worktree: string) => void;
};

/**
 * Per-worktree "reviewed" checkmarks for the Changes view, saved in IndexedDB
 * and shared by every window (persist writes the whole record, so a window
 * holding an old copy would drop the marks another window made). A mark
 * clears when the live change stream reports the file changed again, and all
 * of a worktree's marks clear when the stream may have missed changes
 * (`modules/workbench/events.ts`).
 */
const shared = sharedStorage("changes-reviewed");

export const useReviewedStore = create<ReviewedStore>()(
  persist(
    (set, get) => {
      const update = (worktree: string, patch: (s: ReviewedState) => Partial<ReviewedState> | null) => {
        const current = get().byWorktree[worktree] ?? INITIAL;
        const delta = patch(current);
        if (!delta) return;
        const byWorktree = patchWorktree(get().byWorktree, worktree, INITIAL, () => delta);
        if (byWorktree) set({ byWorktree });
      };
      return {
        byWorktree: {},
        toggle: (worktree, path) =>
          update(worktree, (s) => ({
            paths: s.paths.includes(path) ? s.paths.filter((p) => p !== path) : [...s.paths, path],
          })),
        mark: (worktree, path, reviewed) =>
          update(worktree, (s) => {
            const has = s.paths.includes(path);
            if (has === reviewed) return null;
            return { paths: reviewed ? [...s.paths, path] : s.paths.filter((p) => p !== path) };
          }),
        unmarkPaths: (worktree, paths) => {
          if (paths.length === 0) return;
          const touched = new Set(paths);
          update(worktree, (s) => {
            if (!s.paths.some((p) => touched.has(p))) return null;
            return { paths: s.paths.filter((p) => !touched.has(p)) };
          });
        },
        clear: (worktree) => update(worktree, (s) => (s.paths.length > 0 ? { paths: [] } : null)),
      };
    },
    { name: "changes-reviewed", version: 1, storage: shared.storage },
  ),
);

shared.listen(useReviewedStore);

const EMPTY: string[] = [];

/** Reviewed file paths of a worktree. */
export function useReviewedPaths(worktree: string | null): string[] {
  return useReviewedStore((s) => (worktree && s.byWorktree[worktree]?.paths) || EMPTY);
}
