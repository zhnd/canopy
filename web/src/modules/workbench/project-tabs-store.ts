import { create } from "zustand";
import { persist } from "zustand/middleware";

import { sharedStorage } from "@/lib/state/storage";

type ProjectTabsStore = {
  /** Ids of the projects open as title bar tabs, in tab order. */
  open: string[];
  /** Open a project's tab (at the end) if it has none. */
  add: (project: string) => void;
  /** Close tabs: `keep` true closes every tab but these. */
  close: (projects: string[], keep?: boolean) => void;
};

/**
 * The title bar's open projects. A tab is only a shortcut: closing one keeps
 * the project in the saved list and its worktrees' pages. Shared by every
 * window, like the worktree tabs, so a window's stale copy never overwrites
 * what another saved.
 */
const shared = sharedStorage("project-tabs");

export const useProjectTabs = create<ProjectTabsStore>()(
  persist(
    (set, get) => ({
      open: [],
      // every `set` is a storage write (and a message to the other windows): only call it on a change
      add: (project) => {
        if (!get().open.includes(project)) set({ open: [...get().open, project] });
      },
      close: (projects, keep = false) => {
        const tabs = get().open;
        const next = tabs.filter((t) => projects.includes(t) === keep);
        if (next.length !== tabs.length) set({ open: next });
      },
    }),
    { name: "project-tabs", version: 1, storage: shared.storage },
  ),
);

shared.listen(useProjectTabs);
