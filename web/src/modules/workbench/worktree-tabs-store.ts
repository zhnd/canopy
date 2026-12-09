import { create } from "zustand";
import { persist } from "zustand/middleware";

import { sharedStorage } from "@/lib/state/storage";

type WorktreeTabsStore = {
  /** Worktrees open as title bar tabs, per project id, in tab order. */
  open: Record<string, string[]>;
  /** Open a worktree's tab (at the end) if it has none. */
  add: (project: string, worktree: string) => void;
  /** Close tabs: `keep` true closes every tab but these. */
  close: (project: string, worktrees: string[], keep?: boolean) => void;
};

/**
 * The title bar's open worktrees. Shared by every window, like the
 * preferences: closing a tab in one window closes it in the others, and a
 * window's stale copy never overwrites what another saved.
 */
const shared = sharedStorage("worktree-tabs");

export const useWorktreeTabs = create<WorktreeTabsStore>()(
  persist(
    (set, get) => ({
      open: {},
      // every `set` is a storage write (and a message to the other windows): only call it on a change
      add: (project, worktree) => {
        const tabs = get().open[project] ?? [];
        if (!tabs.includes(worktree)) set({ open: { ...get().open, [project]: [...tabs, worktree] } });
      },
      close: (project, worktrees, keep = false) => {
        const tabs = get().open[project] ?? [];
        const next = tabs.filter((t) => worktrees.includes(t) === keep);
        if (next.length !== tabs.length) set({ open: { ...get().open, [project]: next } });
      },
    }),
    { name: "worktree-tabs", version: 1, storage: shared.storage },
  ),
);

shared.listen(useWorktreeTabs);
